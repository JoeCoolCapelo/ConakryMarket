process.env.RATE_LIMIT_VITRINE_MAX = '3';
const request = require('supertest');
const { createApp } = require('../../src/app');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit, creerMoyenPaiement } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

test('la 4e lecture vitrine depuis la même IP donne 429, mais la commande reste possible', async () => {
  const boutique = await creerBoutique();
  const produit = await creerProduit(boutique.id);
  await creerMoyenPaiement(boutique.id, { type: 'orange_money' });
  for (let i = 0; i < 3; i++) {
    expect((await request(app).get(`/api/vitrine/${boutique.slug}`)).status).toBe(200);
  }
  const bloquee = await request(app).get(`/api/vitrine/${boutique.slug}`);
  expect(bloquee.status).toBe(429);
  expect(bloquee.body.code).toBe('TROP_DE_REQUETES');

  const commande = await request(app).post(`/api/vitrine/${boutique.slug}/commandes`).send({
    client: { nom: 'Mariama Diallo', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu' },
    mode_paiement: 'orange_money',
    total_attendu: Number(produit.prix),
    articles: [{ produit_id: produit.id, quantite: 1 }],
  });
  expect(commande.status).toBe(201);
});
