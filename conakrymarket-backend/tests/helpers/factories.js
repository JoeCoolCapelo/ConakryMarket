// Fabriques de données de test (via prismaAdmin, hors RLS).
const { randomUUID } = require('crypto');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');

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
      ...overrides,
    },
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

// En-tête Authorization (Bearer) pour un utilisateur créé par creerMarchand.
const jetonMarchand = (utilisateur) => `Bearer ${signerJeton({ sub: utilisateur.id, role: utilisateur.role })}`;

module.exports = { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCategorie, creerMoyenPaiement };
