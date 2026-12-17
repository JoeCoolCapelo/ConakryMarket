const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { apercuBoutique } = require('../../src/modules/public/apercuBoutique.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand, creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

// Boutique dont le propriétaire n'a pas encore confirmé son adresse email.
async function boutiqueEnPreparation() {
  const proprietaire = await creerMarchand({ email_verifie_le: null });
  const boutique = await creerBoutique({ proprietaire_id: proprietaire.id });
  return { proprietaire, boutique };
}

describe('boutique « en préparation » (email du vendeur non confirmé)', () => {
  test('infos : indisponible et en préparation ; produits et commande refusés', async () => {
    const { boutique } = await boutiqueEnPreparation();
    const p = await creerProduit(boutique.id);
    const infos = await request(app).get(`/api/vitrine/${boutique.slug}`);
    expect(infos.status).toBe(200);
    expect(infos.body.disponible).toBe(false);
    expect(infos.body.en_preparation).toBe(true);
    expect(infos.body.moyens_paiement).toEqual([]);

    const produits = await request(app).get(`/api/vitrine/${boutique.slug}/produits`);
    expect(produits.status).toBe(403);
    expect(produits.body.code).toBe('BOUTIQUE_INDISPONIBLE');
    const commande = await request(app).post(`/api/vitrine/${boutique.slug}/commandes`).send({
      client: { nom: 'Awa', telephone: '+224620000000' },
      livraison: { quartier: 'Kaloum', details: 'Près du marché' },
      mode_paiement: 'especes_livraison', total_attendu: 1000, articles: [{ produit_id: p.id, quantite: 1 }],
    });
    expect(commande.status).toBe(403);
    expect(await apercuBoutique(boutique.slug)).toBeNull();
  });

  test('le suivi d’une commande reste lisible', async () => {
    const { boutique } = await boutiqueEnPreparation();
    const c = await creerCommande(boutique.id);
    const r = await request(app).get(`/api/vitrine/${boutique.slug}/suivi/${c.jeton_suivi}`);
    expect(r.status).toBe(200);
  });

  test('après confirmation de l’email : boutique visible, plus en préparation', async () => {
    const { proprietaire, boutique } = await boutiqueEnPreparation();
    await prismaAdmin.utilisateur.update({ where: { id: proprietaire.id }, data: { email_verifie_le: new Date() } });
    const infos = await request(app).get(`/api/vitrine/${boutique.slug}`);
    expect(infos.body.disponible).toBe(true);
    expect(infos.body.en_preparation).toBe(false);
    expect((await request(app).get(`/api/vitrine/${boutique.slug}/produits`)).status).toBe(200);
  });

  test('boutique d’un vendeur confirmé mais suspendue : indisponible sans être « en préparation »', async () => {
    const boutique = await creerBoutique({ bloquee_par_admin: true });
    const infos = await request(app).get(`/api/vitrine/${boutique.slug}`);
    expect(infos.body.disponible).toBe(false);
    expect(infos.body.en_preparation).toBe(false);
  });
});
