// Fabriques de données de test (via prismaAdmin, hors RLS).
const { randomUUID } = require('crypto');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const totp = require('../../src/core/totp');

const JOUR_MS = 24 * 60 * 60 * 1000;
const unique = () => randomUUID().slice(0, 8);

async function creerMarchand(overrides = {}) {
  const u = unique();
  return prismaAdmin.utilisateur.create({
    data: {
      nom: `Marchand ${u}`,
      email: `marchand-${u}@test.local`,
      mot_de_passe_hash: 'hash-de-test',
      role: 'marchand',
      email_verifie_le: new Date(),
      ...overrides,
    },
  });
}

// Admin avec 2FA actif depuis la veille (obligatoire) : ses sessions récentes sont acceptées.
async function creerAdmin(overrides = {}) {
  return creerMarchand({
    role: 'admin', totp_secret: totp.chiffrer(totp.genererSecret()), totp_active_le: new Date(Date.now() - JOUR_MS),
    ...overrides,
  });
}

async function creerBoutique(overrides = {}) {
  const u = unique();
  const proprietaire_id = overrides.proprietaire_id ?? (await creerMarchand()).id;
  return prismaAdmin.boutique.create({
    data: {
      slug: `boutique-${u}`,
      nom: `Boutique ${u}`,
      statut: 'essai',
      date_fin_essai: new Date(Date.now() + 14 * JOUR_MS),
      ...overrides,
      proprietaire_id,
    },
  });
}

async function creerProduit(boutiqueId, overrides = {}) {
  const u = unique();
  return prismaAdmin.produit.create({
    data: {
      nom: `Produit ${u}`,
      slug: `produit-${u}`,
      prix: 10000n,
      stock: 10,
      ...overrides,
      boutique_id: boutiqueId,
    },
  });
}

async function creerCategorie(boutiqueId, overrides = {}) {
  const u = unique();
  return prismaAdmin.categorie.create({
    data: { nom: `Catégorie ${u}`, slug: `categorie-${u}`, ...overrides, boutique_id: boutiqueId },
  });
}

async function creerMoyenPaiement(boutiqueId, overrides = {}) {
  return prismaAdmin.moyenPaiement.create({
    data: { type: 'orange_money', numero: '+224620000000', actif: true, ...overrides, boutique_id: boutiqueId },
  });
}

// Commande comme en vitrine : consomme prochain_numero_commande, décrémente le stock, crée ou
// met à jour la fiche client (nb_commandes, total_achats) et l'historique initial ('client').
// articles : [{ produit, quantite }] ; client : { nom?, telephone?, email? }.
async function creerCommande(boutiqueId, { statut = 'nouvelle', articles = [], client = {}, cree_le } = {}) {
  const c = { nom: 'Client Test', telephone: '+224620000001', email: null, ...client };
  const lignes = articles.map(({ produit, quantite }) => ({
    boutique_id: boutiqueId, produit_id: produit.id, nom: produit.nom, prix_unitaire: produit.prix, quantite,
    sous_total: produit.prix * BigInt(quantite),
  }));
  const montant_total = lignes.reduce((s, l) => s + l.sous_total, 0n);
  return prismaAdmin.$transaction(async (tx) => {
    for (const l of lignes) {
      await tx.produit.update({ where: { id: l.produit_id }, data: { stock: { decrement: l.quantite } } });
    }
    const [{ numero }] = await tx.$queryRaw`UPDATE boutiques SET prochain_numero_commande = prochain_numero_commande + 1 WHERE id = ${boutiqueId}::uuid RETURNING prochain_numero_commande - 1 AS numero`;
    const fiche = await tx.clientBoutique.upsert({
      where: { boutique_id_telephone: { boutique_id: boutiqueId, telephone: c.telephone } },
      create: {
        boutique_id: boutiqueId, nom: c.nom, telephone: c.telephone, email: c.email,
        nb_commandes: 1, total_achats: montant_total,
      },
      update: { nb_commandes: { increment: 1 }, total_achats: { increment: montant_total } },
    });
    const commande = await tx.commande.create({
      data: {
        boutique_id: boutiqueId, numero: Number(numero), jeton_suivi: randomUUID().replace(/-/g, ''),
        client_id: fiche.id, client_nom: c.nom, client_telephone: c.telephone, client_email: c.email,
        montant_total, mode_paiement: 'orange_money', statut, ...(cree_le ? { cree_le } : {}),
      },
    });
    await tx.commandeArticle.createMany({ data: lignes.map((l) => ({ ...l, commande_id: commande.id })) });
    await tx.commandeHistorique.create({
      data: { boutique_id: boutiqueId, commande_id: commande.id, statut: 'nouvelle', par: 'client', ...(cree_le ? { date: cree_le } : {}) },
    });
    return commande;
  });
}

// Demande d'abonnement (par défaut : en attente, mensuelle, sur la formule de la boutique).
async function creerAbonnement(boutiqueId, overrides = {}) {
  let { formule_id } = overrides;
  if (!formule_id) {
    ({ formule_id } = await prismaAdmin.boutique.findUniqueOrThrow({ where: { id: boutiqueId }, select: { formule_id: true } }));
  }
  const formule = formule_id
    ? await prismaAdmin.formule.findUniqueOrThrow({ where: { id: formule_id } })
    : await prismaAdmin.formule.findFirstOrThrow({ orderBy: { ordre: 'asc' } });
  const duree = overrides.duree ?? 'mensuel';
  return prismaAdmin.abonnement.create({
    data: {
      duree,
      montant: duree === 'annuel' ? formule.prix_annuel : formule.prix_mensuel,
      statut: 'en_attente',
      mode_paiement: 'orange_money',
      reference: `OM-${unique()}`,
      ...overrides,
      formule_id: formule.id,
      boutique_id: boutiqueId,
    },
  });
}

// En-tête Authorization (Bearer) pour un utilisateur créé par creerMarchand.
const jetonMarchand = (utilisateur) => `Bearer ${signerJeton({ sub: utilisateur.id, role: utilisateur.role })}`;

module.exports = {
  jetonMarchand, creerMarchand, creerAdmin, creerAbonnement, creerBoutique, creerProduit, creerCategorie, creerMoyenPaiement, creerCommande,
};
