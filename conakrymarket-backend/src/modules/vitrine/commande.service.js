// Création d'une commande sans compte depuis la vitrine (spec §6.4, §7.2).
// Tout se passe dans UNE transaction withBoutique : la moindre erreur annule
// stock, numéro, fiche client et commande.
const crypto = require('crypto');
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { formaterReference } = require('../commandes/reference');
const { produitsVisiblesWhere } = require('./catalogue.service');
const evenements = require('../notifications/evenements');
const { prixEffectif } = require('../promotions/prix');
const { lirePromoActive } = require('../promotions/promoActive');

const ESPECES = 'especes_livraison';

// Fusionne les lignes d'un même produit puis trie par produit_id (ordre de verrouillage constant).
function fusionnerLignes(articles) {
  const quantites = new Map();
  for (const { produit_id, quantite } of articles) {
    quantites.set(produit_id, (quantites.get(produit_id) || 0) + quantite);
  }
  return [...quantites.entries()]
    .map(([produit_id, quantite]) => ({ produit_id, quantite }))
    .sort((a, b) => (a.produit_id < b.produit_id ? -1 : a.produit_id > b.produit_id ? 1 : 0));
}

// Moyen de paiement correspondant au mode, ou null s'il n'est pas (ou plus) proposé.
// Une boutique sans moyen actif n'accepte que les espèces à la livraison.
async function trouverMoyenPaiement(tx, boutiqueId, mode) {
  const moyens = await tx.moyenPaiement.findMany({ where: { boutique_id: boutiqueId, actif: true } });
  if (moyens.length === 0 && mode === ESPECES) return { type: ESPECES, numero: null };
  const moyen = moyens.find((m) => m.type === mode);
  if (!moyen) return null;
  return { type: moyen.type, numero: mode === ESPECES ? null : moyen.numero ?? null };
}

async function choisirMoyenPaiement(tx, boutiqueId, mode) {
  const moyen = await trouverMoyenPaiement(tx, boutiqueId, mode);
  if (!moyen) {
    throw new AppError("Ce mode de paiement n'est pas proposé par la boutique.", 400, 'MODE_PAIEMENT_INDISPONIBLE');
  }
  return moyen;
}

async function creerCommande(boutique, donnees) {
  const b = boutique.id;
  const { client } = donnees;
  const lignes = fusionnerLignes(donnees.articles);

  return withBoutique(b, async (tx) => {
    const moyen = await choisirMoyenPaiement(tx, b, donnees.mode_paiement);

    const visibles = await produitsVisiblesWhere(tx, boutique);
    const ids = lignes.map((l) => l.produit_id);
    const produits = await tx.produit.findMany({
      where: { AND: [visibles, { id: { in: ids } }] },
      select: { id: true, nom: true, prix: true, categorie_id: true },
    });
    const parId = new Map(produits.map((p) => [p.id, p]));
    const absents = ids.filter((id) => !parId.has(id));
    if (absents.length) {
      throw new AppError('Un ou plusieurs produits ne sont plus disponibles.', 400, 'PRODUIT_INDISPONIBLE',
        absents.map((produit_id) => ({ produit_id })));
    }

    // Prix du moment : une seule lecture de la promo, un seul « maintenant » pour toute la commande.
    const promo = await lirePromoActive(tx, b, new Date());
    const articles = lignes.map(({ produit_id, quantite }) => {
      const p = parId.get(produit_id);
      const { prix_effectif, reduction } = prixEffectif(p, promo);
      return {
        boutique_id: b, produit_id, nom: p.nom, prix_unitaire: prix_effectif, prix_normal: p.prix, quantite,
        sous_total: prix_effectif * BigInt(quantite), reduction,
      };
    });
    const montant_total = articles.reduce((s, a) => s + a.sous_total, 0n);
    if (BigInt(donnees.total_attendu) !== montant_total) {
      throw new AppError('Les prix ont changé depuis l\'affichage de votre panier.', 409, 'PRIX_MODIFIE', {
        total: Number(montant_total),
        articles: articles.map((a) => ({
          produit_id: a.produit_id, prix_effectif: Number(a.prix_unitaire), reduction: a.reduction,
        })),
      });
    }
    const avecReduction = articles.some((a) => a.reduction !== null);

    // Décrément atomique, ligne par ligne dans l'ordre des produit_id.
    for (const { produit_id, quantite } of lignes) {
      const n = await tx.$executeRaw`UPDATE produits SET stock = stock - ${quantite} WHERE id = ${produit_id}::uuid AND boutique_id = ${b}::uuid AND actif = true AND stock >= ${quantite}`;
      if (n === 0) {
        const actuel = await tx.produit.findFirst({
          where: { id: produit_id, boutique_id: b }, select: { nom: true, stock: true },
        });
        throw new AppError('Stock insuffisant pour un ou plusieurs produits.', 409, 'STOCK_INSUFFISANT', [
          { produit_id, nom: actuel?.nom ?? null, stock_disponible: actuel?.stock ?? 0 },
        ]);
      }
    }

    const [{ numero: brut }] = await tx.$queryRaw`UPDATE boutiques SET prochain_numero_commande = prochain_numero_commande + 1 WHERE id = ${b}::uuid RETURNING prochain_numero_commande - 1 AS numero`;
    const numero = Number(brut);

    const adresse = [client.quartier, client.ville].filter(Boolean).join(', ') || null;
    const fiche = await tx.clientBoutique.upsert({
      where: { boutique_id_telephone: { boutique_id: b, telephone: client.telephone } },
      create: {
        boutique_id: b, nom: client.nom, telephone: client.telephone, email: client.email ?? null, adresse,
        nb_commandes: 1, total_achats: montant_total,
      },
      update: {
        nom: client.nom,
        ...(client.email ? { email: client.email } : {}),
        nb_commandes: { increment: 1 },
        total_achats: { increment: montant_total },
      },
      select: { id: true },
    });

    const commande = await tx.commande.create({
      data: {
        boutique_id: b,
        numero,
        jeton_suivi: crypto.randomBytes(24).toString('base64url'),
        client_id: fiche.id,
        client_nom: client.nom,
        client_telephone: client.telephone,
        client_email: client.email ?? null,
        client_ville: client.ville ?? null,
        client_quartier: client.quartier ?? null,
        client_details: client.details ?? null,
        montant_total,
        mode_paiement: donnees.mode_paiement,
        promotion_titre: avecReduction ? promo.titre : null,
        promotion_pourcentage: avecReduction ? promo.pourcentage : null,
      },
    });
    await tx.commandeArticle.createMany({
      data: articles.map(({ reduction, ...a }) => ({ ...a, commande_id: commande.id })),
    });
    await tx.commandeHistorique.create({
      data: { boutique_id: b, commande_id: commande.id, statut: 'nouvelle', par: 'client' },
    });

    // Enfilé dans la transaction : annulé avec la commande (rupture de stock, etc.), jamais envoyé ici.
    await evenements.commandeCreee(tx, { boutique, commande, articles });

    const reference = formaterReference(numero);
    return {
      commande: {
        numero, reference, jeton_suivi: commande.jeton_suivi, statut: commande.statut,
        montant_total, mode_paiement: commande.mode_paiement, cree_le: commande.cree_le,
      },
      instructions_paiement: { type: moyen.type, numero: moyen.numero, montant_total, reference },
      lien_suivi: `/b/${boutique.slug}/suivi/${commande.jeton_suivi}`,
    };
  });
}

module.exports = { creerCommande, fusionnerLignes, trouverMoyenPaiement };
