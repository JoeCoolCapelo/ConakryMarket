const path = require('path');
process.env.FRONTEND_DIST = path.join(__dirname, '..', 'fixtures', 'dist');
process.env.FRONTEND_URL = 'https://conakrymarket.test';
const request = require('supertest');
const { createApp } = require('../../src/app');
const { creerBoutique } = require('../helpers/factories');
const { disconnect } = require('../helpers/db');

const app = createApp();
afterAll(disconnect);

const NEUTRE = 'og:title" content="ConakryMarket — Créez votre boutique en ligne"';

test('route profonde → index.html sans cache', async () => {
  const r = await request(app).get('/dashboard/commandes/42');
  expect(r.status).toBe(200);
  expect(r.headers['content-type']).toMatch(/text\/html/);
  expect(r.headers['cache-control']).toBe('no-cache');
  expect(r.text).toContain(NEUTRE);
  expect(r.text).toContain('content="https://conakrymarket.test/logo.jpg"');
});

test('/api inconnu → 404 JSON', async () => {
  const r = await request(app).get('/api/inconnue');
  expect(r.status).toBe(404);
  expect(r.body.code).toBe('ROUTE_INTROUVABLE');
});

test('fichiers statiques : assets immuables, absent → 404 texte', async () => {
  const ok = await request(app).get('/assets/app-test.js');
  expect(ok.status).toBe(200);
  expect(ok.headers['cache-control']).toContain('immutable');
  expect(ok.headers['cache-control']).toContain('max-age=31536000');
  const ko = await request(app).get('/assets/absent.js');
  expect(ko.status).toBe(404);
  expect(ko.text).not.toContain('<html');
});

test('Open Graph d’une boutique, échappé, sur /b/:slug et sous-chemins', async () => {
  const b = await creerBoutique({ nom: 'Chez <Fanta> "&" Fils', logo_url: 'https://res.cloudinary.com/x/logo.png' });
  for (const p of [`/b/${b.slug}`, `/b/${b.slug}/produits`]) {
    const r = await request(app).get(p);
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-cache');
    expect(r.text).toContain('og:title" content="Chez &lt;Fanta&gt; &quot;&amp;&quot; Fils"');
    expect(r.text).toContain('<title>Chez &lt;Fanta&gt; &quot;&amp;&quot; Fils</title>');
    expect(r.text).toContain('og:image" content="https://res.cloudinary.com/x/logo.png"');
    expect(r.text).toContain('Commandez en ligne chez Chez &lt;Fanta&gt;');
    expect(r.text).toContain(`og:url" content="https://conakrymarket.test${p}"`);
  }
});

test('boutique sans logo ni bannière → image de la plateforme, absolue', async () => {
  const b = await creerBoutique({ nom: 'Sans Image', logo_url: null, banniere_url: null });
  const r = await request(app).get(`/b/${b.slug}`);
  expect(r.status).toBe(200);
  expect(r.text).toContain('og:title" content="Sans Image"');
  expect(r.text).toContain('og:image" content="https://conakrymarket.test/logo.jpg"');
});

test('boutique bloquée ou slug inconnu → Open Graph neutre', async () => {
  const b = await creerBoutique({ nom: 'Boutique Bloquée', bloquee_par_admin: true });
  for (const p of [`/b/${b.slug}`, '/b/slug-inconnu-xyz']) {
    const r = await request(app).get(p);
    expect(r.status).toBe(200);
    expect(r.text).toContain(NEUTRE);
    expect(r.text).not.toContain('Boutique Bloquée');
  }
});

test('CSP compatible avec le frontend', async () => {
  const r = await request(app).get('/dashboard');
  const csp = r.headers['content-security-policy'];
  expect(csp).toContain("img-src 'self' data: https://res.cloudinary.com https://images.unsplash.com");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
  expect(csp).toContain("font-src 'self' https://fonts.gstatic.com");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("media-src 'self' blob:");
  expect(csp).toContain("frame-ancestors 'none'");
});

test('sans dossier construit → 404 JSON comme avant', () => {
  let appSans;
  const ancien = process.env.FRONTEND_DIST;
  process.env.FRONTEND_DIST = path.join(__dirname, 'dossier-absent');
  jest.isolateModules(() => { appSans = require('../../src/app').createApp(); });
  process.env.FRONTEND_DIST = ancien;
  return request(appSans).get('/dashboard').then((r) => {
    expect(r.status).toBe(404);
    expect(r.body.code).toBe('ROUTE_INTROUVABLE');
  });
});

test('application installable : service worker et fiche de l’appli toujours revérifiés', async () => {
  const sw = await request(app).get('/sw.js');
  expect(sw.status).toBe(200);
  expect(sw.headers['cache-control']).toBe('no-cache');
  expect(sw.headers['content-type']).toMatch(/javascript/);
  const m = await request(app).get('/manifest.webmanifest');
  expect(m.status).toBe(200);
  expect(m.headers['cache-control']).toBe('no-cache');
  expect(m.headers['content-type']).toMatch(/application\/manifest\+json/);
});
