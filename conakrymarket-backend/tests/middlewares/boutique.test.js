const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const { protect, authorize } = require('../../src/middlewares/auth');
const { resolveBoutiqueFromSlug, resolveBoutiqueFromUser } = require('../../src/middlewares/resolveBoutique');
const { gardeAbonnement } = require('../../src/middlewares/gardeAbonnement');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand, creerBoutique } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
const dans = (n) => new Date(Date.now() + n * JOUR_MS);

let app;
beforeAll(() => {
  app = createApp({
    extraRoutes: (r) => {
      r.get('/t/vitrine/:slug', resolveBoutiqueFromSlug, (req, res) => res.json({ slug: req.boutique.slug }));
      r.get('/t/marchand', protect, authorize('marchand'), resolveBoutiqueFromUser, gardeAbonnement, (req, res) =>
        res.json({ id: req.boutique.id, statut: req.boutique.statut })
      );
    },
  });
});
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
});
afterAll(disconnect);

const jeton = (u) => signerJeton({ sub: u.id, role: u.role });
const get = (u) => request(app).get('/t/marchand').set('Authorization', `Bearer ${jeton(u)}`);

describe('resolveBoutiqueFromSlug', () => {
  test('slug inexistant → 404', async () => {
    const res = await request(app).get('/t/vitrine/inconnue');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('BOUTIQUE_INTROUVABLE');
  });
  test.each(['%00', 'a%00b', 'AB', 'a', 'x'.repeat(41), '-abc', 'a--b'])('slug invalide %s → 404 (pas de 500)', async (slug) => {
    const res = await request(app).get(`/t/vitrine/${slug}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('BOUTIQUE_INTROUVABLE');
  });
  test('slug existant → 200', async () => {
    const b = await creerBoutique();
    const res = await request(app).get(`/t/vitrine/${b.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe(b.slug);
  });
});

describe('chaîne marchand', () => {
  test('essai → 200', async () => {
    const m = await creerMarchand();
    await creerBoutique({ proprietaire_id: m.id });
    const res = await get(m);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('essai');
  });

  test('essai expiré → 403 BOUTIQUE_SUSPENDUE et statut stocké mis à jour', async () => {
    const m = await creerMarchand();
    const b = await creerBoutique({ proprietaire_id: m.id, date_fin_essai: dans(-1) });
    const res = await get(m);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_SUSPENDUE');
    expect(res.body.message).toBe('Votre abonnement a expiré. Renouvelez-le pour réactiver votre boutique.');
    const en_base = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
    expect(en_base.statut).toBe('suspendue');
  });

  test('bloquée par admin → 403 BOUTIQUE_BLOQUEE même avec abonnement valide', async () => {
    const m = await creerMarchand();
    await creerBoutique({
      proprietaire_id: m.id,
      statut: 'active',
      date_fin_abonnement: dans(30),
      bloquee_par_admin: true,
    });
    const res = await get(m);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_BLOQUEE');
    expect(res.body.message).toBe('Votre boutique a été bloquée. Contactez le support.');
  });

  test('abonnement à 3 jours → 200 + X-Abonnement-Alerte: 3', async () => {
    const m = await creerMarchand();
    const b = await creerBoutique({
      proprietaire_id: m.id,
      statut: 'active',
      date_fin_essai: dans(-30),
      date_fin_abonnement: new Date(Date.now() + 3 * JOUR_MS - 60 * 1000),
    });
    const res = await get(m);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('alerte');
    expect(res.headers['x-abonnement-alerte']).toBe('3');
    const en_base = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
    expect(en_base.statut).toBe('alerte');
  });

  test("statut périmé : une prolongation admin survenue après la lecture n'est pas écrasée", async () => {
    const b = await creerBoutique({ statut: 'active', date_fin_essai: dans(-30), date_fin_abonnement: dans(-1) });
    const lue = await prismaAdmin.boutique.findUniqueOrThrow({ where: { id: b.id } });
    // validation admin entre la lecture (req.boutique) et l'écriture du garde
    const prolongee = dans(30);
    await prismaAdmin.boutique.update({ where: { id: b.id }, data: { date_fin_abonnement: prolongee, statut: 'active' } });
    const req = { boutique: lue };
    const res = { set: () => {} };
    const err = await new Promise((resolve) => gardeAbonnement(req, res, resolve));
    expect(err.code).toBe('BOUTIQUE_SUSPENDUE');
    const en_base = await prismaAdmin.boutique.findUniqueOrThrow({ where: { id: b.id } });
    expect(en_base.statut).toBe('active');
    expect(en_base.date_fin_abonnement.getTime()).toBe(prolongee.getTime());
  });

  test('admin → 403 ACCES_INTERDIT', async () => {
    const a = await prismaAdmin.utilisateur.create({
      data: { nom: 'Admin', email: 'admin@test.local', mot_de_passe_hash: 'x', role: 'admin', totp_active_le: new Date(Date.now() - 86_400_000) },
    });
    const res = await get(a);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCES_INTERDIT');
  });

  test("marchand sans boutique → 404 BOUTIQUE_INTROUVABLE", async () => {
    const m = await creerMarchand();
    const res = await get(m);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('BOUTIQUE_INTROUVABLE');
  });

  test('marchand A obtient toujours sa boutique, jamais celle de B', async () => {
    const a = await creerMarchand();
    const b = await creerMarchand();
    const ba = await creerBoutique({ proprietaire_id: a.id });
    const bb = await creerBoutique({ proprietaire_id: b.id });
    expect((await get(a)).body.id).toBe(ba.id);
    expect((await get(b)).body.id).toBe(bb.id);
  });
});
