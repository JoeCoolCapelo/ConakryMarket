const request = require('supertest');
const { createApp } = require('../../src/app');
const { invaliderChiffres } = require('../../src/modules/public/accueil.routes');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  invaliderChiffres();
  app = createApp();
});
afterAll(disconnect);

test('GET /api/public/chiffres sans jeton : boutiques disponibles, produits actifs, commandes non annulées', async () => {
  const active = await creerBoutique();
  const p1 = await creerProduit(active.id);
  await creerProduit(active.id);
  await creerProduit(active.id, { actif: false });
  const suspendue = await creerBoutique({ date_fin_essai: new Date(Date.now() - JOUR_MS), date_fin_abonnement: null });
  for (let i = 0; i < 3; i++) await creerProduit(suspendue.id);
  await creerCommande(active.id, { statut: 'annulee', articles: [{ produit: p1, quantite: 1 }] });

  const res = await request(app).get('/api/public/chiffres');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ boutiques: 1, produits: 2, commandes: 0 });
  expect(res.headers['cache-control']).toBe('public, max-age=300');
});

test('chiffres : une boutique bloquée n’est pas comptée, une commande non annulée l’est', async () => {
  const a = await creerBoutique();
  const p = await creerProduit(a.id);
  const b = await creerBoutique({ bloquee_par_admin: true, bloquee_le: new Date() });
  await creerProduit(b.id);
  await creerCommande(a.id, { statut: 'livree', articles: [{ produit: p, quantite: 1 }] });
  const res = await request(app).get('/api/public/chiffres');
  expect(res.body).toEqual({ boutiques: 1, produits: 1, commandes: 1 });
});

test('aucune liste publique de boutiques : /boutiques-vitrines et /boutiques → 404', async () => {
  await creerBoutique({ nom: 'A' });
  expect((await request(app).get('/api/public/boutiques-vitrines')).status).toBe(404);
  expect((await request(app).get('/api/public/boutiques')).status).toBe(404);
});

test('GET /api/public/chiffres est gardé 60 s en mémoire jusqu’à invaliderChiffres()', async () => {
  await creerBoutique();
  const premier = await request(app).get('/api/public/chiffres');
  expect(premier.body.boutiques).toBe(1);
  await creerBoutique();
  const second = await request(app).get('/api/public/chiffres');
  expect(second.body).toEqual(premier.body);
  expect(second.headers['cache-control']).toBe('public, max-age=300');
  invaliderChiffres();
  const apres = await request(app).get('/api/public/chiffres');
  expect(apres.body.boutiques).toBe(2);
});
