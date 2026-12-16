// Suivi d'une commande par jeton et dépôt d'avis (spec §6.4, §6.5). Sous RLS, sans compte client.
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { nomPublic } = require('./affichage');
const { formaterReference } = require('../commandes/reference');
const { trouverMoyenPaiement } = require('./commande.service');

const { prixNormal, promotionDe } = require('../promotions/commandePromo');

const FORMAT_JETON = /^[A-Za-z0-9_-]{32}$/;

const introuvable = () => new AppError('Commande introuvable.', 404, 'COMMANDE_INTROUVABLE');

async function chargerCommande(tx, boutiqueId, jeton) {
  if (!FORMAT_JETON.test(jeton)) throw introuvable();
  const commande = await tx.commande.findFirst({
    where: { boutique_id: boutiqueId, jeton_suivi: jeton },
    include: { articles: true, historique: true },
  });
  if (!commande) throw introuvable();
  return commande;
}

async function lireSuivi(boutique, disponible, jeton) {
  return withBoutique(boutique.id, async (tx) => {
    const c = await chargerCommande(tx, boutique.id, jeton);
    const reference = formaterReference(c.numero);
    const moyen = await trouverMoyenPaiement(tx, boutique.id, c.mode_paiement);

    let avis_possibles = [];
    if (disponible && c.statut === 'livree') {
      const deposes = await tx.avis.findMany({
        where: { boutique_id: boutique.id, commande_id: c.id }, select: { produit_id: true },
      });
      const dejaFaits = new Set(deposes.map((a) => a.produit_id));
      avis_possibles = c.articles
        .filter((a) => a.produit_id && !dejaFaits.has(a.produit_id))
        .map((a) => ({ produit_id: a.produit_id, nom: a.nom }));
    }

    return {
      commande: {
        reference,
        statut: c.statut,
        montant_total: c.montant_total,
        promotion: promotionDe(c),
        mode_paiement: c.mode_paiement,
        cree_le: c.cree_le,
        client: { nom: c.client_nom, ville: c.client_ville, quartier: c.client_quartier },
        articles: c.articles.map((a) => ({
          produit_id: a.produit_id, nom: a.nom, prix_unitaire: a.prix_unitaire,
          prix_normal: prixNormal(a),
          quantite: a.quantite, sous_total: a.sous_total,
        })),
        historique: c.historique
          .map((h) => ({ statut: h.statut, date: h.date }))
          .sort((x, y) => x.date - y.date),
      },
      boutique: {
        nom: boutique.nom, logo_url: boutique.logo_url, telephone: boutique.telephone,
        whatsapp: boutique.whatsapp, adresse: boutique.adresse, ville: boutique.ville, disponible,
      },
      instructions_paiement: {
        type: moyen ? moyen.type : c.mode_paiement,
        numero: moyen ? moyen.numero : null,
        montant_total: c.montant_total,
        reference,
      },
      avis_possibles,
    };
  });
}

async function deposerAvis(boutique, jeton, { produit_id, note, commentaire }) {
  const b = boutique.id;
  try {
    return await withBoutique(b, async (tx) => {
      const c = await chargerCommande(tx, b, jeton);
      if (c.statut !== 'livree') {
        throw new AppError('Vous pourrez donner votre avis une fois la commande livrée.', 403, 'AVIS_NON_AUTORISE');
      }
      if (!c.articles.some((a) => a.produit_id === produit_id)) {
        throw new AppError("Ce produit ne fait pas partie de la commande.", 400, 'PRODUIT_HORS_COMMANDE');
      }
      const existant = await tx.avis.findUnique({
        where: { commande_id_produit_id: { commande_id: c.id, produit_id } },
        select: { id: true },
      });
      if (existant) throw new AppError('Vous avez déjà donné votre avis sur ce produit.', 409, 'AVIS_EXISTANT');

      // Même verrou que la modération (avis.service) : le recalcul de note_moyenne ne peut pas
      // écraser un masquage concurrent avec une moyenne périmée.
      await tx.$queryRaw`SELECT id FROM produits WHERE id = ${produit_id}::uuid AND boutique_id = ${b}::uuid FOR UPDATE`;
      const avis = await tx.avis.create({
        data: { boutique_id: b, produit_id, commande_id: c.id, nom_client: c.client_nom, note, commentaire: commentaire ?? null },
      });
      const { _avg } = await tx.avis.aggregate({
        where: { boutique_id: b, produit_id, masque: false }, _avg: { note: true },
      });
      await tx.produit.updateMany({
        where: { id: produit_id, boutique_id: b }, data: { note_moyenne: _avg.note ?? 0 },
      });
      return {
        avis: {
          produit_id: avis.produit_id, note: avis.note, commentaire: avis.commentaire,
          nom_client: nomPublic(avis.nom_client), cree_le: avis.cree_le,
        },
      };
    });
  } catch (err) {
    // Dépôt concurrent : la contrainte unique (commande, produit) a tranché.
    if (err && err.code === 'P2002') {
      throw new AppError('Vous avez déjà donné votre avis sur ce produit.', 409, 'AVIS_EXISTANT');
    }
    throw err;
  }
}

module.exports = { lireSuivi, deposerAvis };
