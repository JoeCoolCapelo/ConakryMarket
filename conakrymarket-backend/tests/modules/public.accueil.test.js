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

const ilYa = (jours) => new Date(Date.now() - jours * JOUR_MS);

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

test('GET /api/public/boutiques-vitrines : les 3 premières boutiques arrivées, indisponibles exclues, avec le total', async () => {
  await creerBoutique({ nom: 'D', cree_le: ilYa(1) });
  const A = await creerBoutique({ nom: 'A', ville: 'Conakry', description: 'Boutique A', cree_le: ilYa(10) });
  await creerBoutique({ nom: 'Bloquée', cree_le: ilYa(9), bloquee_par_admin: true, bloquee_le: new Date() });
  await creerBoutique({ nom: 'Suspendue', cree_le: ilYa(8), date_fin_essai: ilYa(1), date_fin_abonnement: null });
  await creerBoutique({ nom: 'B', cree_le: ilYa(7) });
  await creerBoutique({ nom: 'C', cree_le: ilYa(5) });

  const res = await request(app).get('/api/public/boutiques-vitrines');
  expect(res.status).toBe(200);
  expect(res.body.boutiques.map((b) => b.nom)).toEqual(['A', 'B', 'C']);
  expect(res.body.total).toBe(4);
  expect(Object.keys(res.body.boutiques[0]).sort()).toEqual(
    ['banniere_url', 'couleur_principale', 'description', 'logo_url', 'nom', 'slug', 'ville']
  );
  expect(res.body.boutiques[0]).toMatchObject({ slug: A.slug, ville: 'Conakry', description: 'Boutique A' });
  expect(res.headers['cache-control']).toBe('public, max-age=300');
});

test('boutiques-vitrines : aucune boutique → liste vide, total 0', async () => {
  const res = await request(app).get('/api/public/boutiques-vitrines');
  expect(res.body).toEqual({ boutiques: [], total: 0 });
});

test('GET /api/public/boutiques : toutes les boutiques disponibles par ordre d’arrivée, paginées', async () => {
  for (let i = 1; i <= 5; i++) await creerBoutique({ nom: `B${i}`, cree_le: ilYa(10 - i) });
  await creerBoutique({ nom: 'Bloquée', bloquee_par_admin: true, bloquee_le: new Date() });
  const p1 = await request(app).get('/api/public/boutiques?par_page=2');
  expect(p1.status).toBe(200);
  expect(p1.body).toMatchObject({ total: 5, page: 1, par_page: 2 });
  expect(p1.body.boutiques.map((b) => b.nom)).toEqual(['B1', 'B2']);
  const p3 = await request(app).get('/api/public/boutiques?par_page=2&page=3');
  expect(p3.body.boutiques.map((b) => b.nom)).toEqual(['B5']);
  expect(p3.body.boutiques[0]).not.toHaveProperty('id');
});

test('boutiques : recherche par nom ou ville, sans tenir compte des majuscules ; % et _ pris à la lettre', async () => {
  await creerBoutique({ nom: 'Chez Fanta', ville: 'Kindia' });
  await creerBoutique({ nom: 'Mode Kaloum', ville: 'Conakry' });
  await creerBoutique({ nom: 'Sport_Pro', ville: 'Conakry' });
  let res = await request(app).get('/api/public/boutiques?q=fanta');
  expect(res.body.boutiques.map((b) => b.nom)).toEqual(['Chez Fanta']);
  res = await request(app).get('/api/public/boutiques?q=conakry');
  expect(res.body.total).toBe(2);
  res = await request(app).get(`/api/public/boutiques?q=${encodeURIComponent('%')}`);
  expect(res.body.total).toBe(0);
  res = await request(app).get('/api/public/boutiques?q=o_t');
  expect(res.body.total).toBe(0);
});

test('boutiques : paramètre inconnu ou page invalide → 400', async () => {
  expect((await request(app).get('/api/public/boutiques?tri=nom')).status).toBe(400);
  expect((await request(app).get('/api/public/boutiques?page=0')).status).toBe(400);
  expect((await request(app).get('/api/public/boutiques?par_page=100')).status).toBe(400);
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
