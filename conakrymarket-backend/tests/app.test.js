const request = require('supertest');
const express = require('express');
const { z } = require('zod');
const { createApp } = require('../src/app');
const { validate } = require('../src/middlewares/validate');
const { AppError } = require('../src/core/errors');
const { disconnect } = require('./helpers/db');

const app = createApp();
afterAll(disconnect);

test('health', async () => {
  const r = await request(app).get('/api/health');
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ status: 'ok' });
});
test('route inconnue → 404 JSON', async () => {
  const r = await request(app).get('/api/nope');
  expect(r.status).toBe(404);
  expect(r.body.code).toBe('ROUTE_INTROUVABLE');
});
test('en-têtes helmet présents', async () => {
  const r = await request(app).get('/api/health');
  expect(r.headers['x-content-type-options']).toBe('nosniff');
});
test('CORS : origine autorisée reflétée, autre refusée', async () => {
  const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  const ko = await request(app).get('/api/health').set('Origin', 'http://evil.com');
  expect(ko.headers['access-control-allow-origin']).toBeUndefined();
});
test('CORS : X-Abonnement-Alerte exposé aux origines autorisées', async () => {
  const r = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(r.headers['access-control-expose-headers']).toMatch(/X-Abonnement-Alerte/i);
});
test('corps JSON > 100 ko → 413', async () => {
  const r = await request(app).post('/api/health').set('Content-Type', 'application/json').send(JSON.stringify({ x: 'a'.repeat(110000) }));
  expect(r.status).toBe(413);
  expect(r.body.code).toBe('CORPS_TROP_GROS');
});
test('JSON invalide → 400', async () => {
  const r = await request(app).post('/api/health').set('Content-Type', 'application/json').send('{bad');
  expect(r.status).toBe(400);
  expect(r.body.code).toBe('JSON_INVALIDE');
});
test('erreur inattendue → 500 sans stack hors développement', async () => {
  const a = createApp({ extraRoutes: (r) => r.get('/api/boom', () => { throw new Error('secret'); }) });
  const r = await request(a).get('/api/boom');
  expect(r.status).toBe(500);
  expect(r.body.code).toBe('ERREUR_SERVEUR');
  expect(r.body.stack).toBeUndefined();
  expect(r.body.message).not.toMatch('secret');
});
test('une erreur n’est jamais mise en cache, même après un Cache-Control public', async () => {
  const a = createApp({
    extraRoutes: (r) => r.get('/api/cache-boom', (req, res) => {
      res.set('Cache-Control', 'public, max-age=300');
      throw new Error('panne');
    }),
  });
  const r = await request(a).get('/api/cache-boom');
  expect(r.status).toBe(500);
  expect(r.headers['cache-control']).toBe('no-store');
});
test('les BigInt (montants GNF) sont sérialisés en nombres', async () => {
  const a = createApp({ extraRoutes: (r) => r.get('/api/big', (req, res) => res.json({ prix: 150000n })) });
  expect((await request(a).get('/api/big')).body).toEqual({ prix: 150000 });
});
test('BigInt hors plage sûre sérialisé en chaîne', async () => {
  const a = createApp({ extraRoutes: (r) => r.get('/api/big', (req, res) => res.json({ prix: 9007199254740993n })) });
  expect((await request(a).get('/api/big')).body).toEqual({ prix: '9007199254740993' });
});
test('AppError, P2002 et P2025 mappés', async () => {
  const a = createApp({
    extraRoutes: (r) => {
      r.get('/api/app', () => { throw new AppError('Interdit', 403, 'INTERDIT'); });
      r.get('/api/dup', () => { throw Object.assign(new Error('x'), { code: 'P2002' }); });
      r.get('/api/nf', () => { throw Object.assign(new Error('x'), { code: 'P2025' }); });
    },
  });
  const e1 = await request(a).get('/api/app');
  expect(e1.status).toBe(403);
  expect(e1.body).toEqual({ status: 'fail', code: 'INTERDIT', message: 'Interdit' });
  expect((await request(a).get('/api/dup')).body.code).toBe('CONFLIT');
  expect((await request(a).get('/api/dup')).status).toBe(409);
  const nf = await request(a).get('/api/nf');
  expect(nf.status).toBe(404);
  expect(nf.body.code).toBe('INTROUVABLE');
});
test('validate : refuse les champs inconnus et remplace req.body', async () => {
  const a = createApp({
    extraRoutes: (r) => r.post('/api/v', validate({ body: z.object({ n: z.coerce.number() }).strict() }), (req, res) => res.json({ n: req.body.n })),
  });
  const ok = await request(a).post('/api/v').send({ n: '5' });
  expect(ok.body).toEqual({ n: 5 });
  const ko = await request(a).post('/api/v').send({ n: 1, boutique_id: 'x' });
  expect(ko.status).toBe(400);
  expect(ko.body.code).toBe('VALIDATION');
  expect(ko.body.message).toBe('Données invalides');
  expect(ko.body.erreurs.length).toBeGreaterThan(0);
  expect(ko.body.erreurs[0]).toHaveProperty('champ');
  expect(ko.body.erreurs[0]).toHaveProperty('message');
});
test('limiteurConnexion : 429 après le maximum', async () => {
  const config = require('../src/core/config');
  const { limiteurConnexion } = require('../src/middlewares/rateLimit');
  const a = express();
  a.post('/l', limiteurConnexion, (req, res) => res.json({ ok: 1 }));
  for (let i = 0; i < config.rateLimit.loginMax; i++) await request(a).post('/l');
  const r = await request(a).post('/l');
  expect(r.status).toBe(429);
  expect(r.body).toEqual({ status: 'fail', code: 'TROP_DE_REQUETES', message: 'Trop de tentatives, réessayez plus tard.' });
});
test('AppError avec details : details renvoyés tels quels', async () => {
  const details = [{ produit_id: 'x', stock_disponible: 0 }];
  const a = createApp({
    extraRoutes: (r) => {
      r.get('/api/det', () => { throw new AppError('Stock insuffisant.', 409, 'STOCK_INSUFFISANT', details); });
      r.get('/api/nodet', () => { throw new AppError('Interdit', 403, 'INTERDIT'); });
    },
  });
  const r = await request(a).get('/api/det');
  expect(r.status).toBe(409);
  expect(r.body.details).toEqual(details);
  const r2 = await request(a).get('/api/nodet');
  expect(r2.body).not.toHaveProperty('details');
});
test('limiteur de commande : 429 après le maximum', async () => {
  const config = require('../src/core/config');
  const { creerLimiteurCommande } = require('../src/middlewares/rateLimit');
  expect(config.rateLimit.commandeMax).toBe(30);
  expect(config.rateLimit.commandeWindowMs).toBe(900000);
  expect(config.rateLimit.avisMax).toBe(30);
  expect(config.rateLimit.avisWindowMs).toBe(900000);
  const a = express();
  a.post('/:slug/c', creerLimiteurCommande(), (req, res) => res.json({ ok: 1 }));
  for (let i = 0; i < config.rateLimit.commandeMax; i++) await request(a).post('/x/c');
  const r = await request(a).post('/x/c');
  expect(r.status).toBe(429);
  expect(r.body.code).toBe('TROP_DE_REQUETES');
  expect((await request(a).post('/y/c')).status).toBe(200);
});
