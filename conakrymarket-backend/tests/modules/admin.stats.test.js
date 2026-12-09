const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { calculerStatut } = require('../../src/modules/boutiques/statut');
const statsService = require('../../src/modules/admin/stats.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerAdmin, creerBoutique, creerProduit, creerCommande, creerAbonnement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
let app;
let auth;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
  auth = jetonMarchand(await creerAdmin());
});
afterAll(disconnect);

const dans = (jours) => new Date(Date.now() + jours * JOUR_MS);
const stats = () => request(app).get('/api/admin/stats').set('Authorization', auth);

describe('cohérence calculerStatut / SQL (par_statut)', () => {
  test('les comptes SQL égalent ceux de calculerStatut aux dates limites', async () => {
    const maintenant = new Date('2026-06-01T12:00:00.000Z');
    const seuil = 7;
    const t = (ms) => new Date(maintenant.getTime() + ms);
    const cas = [
      { date_fin_abonnement: t(-1000), date_fin_essai: null },
      { date_fin_abonnement: t(seuil * JOUR_MS), date_fin_essai: null },
      { date_fin_abonnement: t(seuil * JOUR_MS + 1000), date_fin_essai: null },
      { date_fin_abonnement: null, date_fin_essai: t(-1000) },
      { date_fin_abonnement: t(30 * JOUR_MS), date_fin_essai: t(5 * JOUR_MS) },
      { date_fin_abonnement: null, date_fin_essai: t(1000) },
    ];
    const attendu = { essai: 0, active: 0, alerte: 0, suspendue: 0, bloquee: 0 };
    for (const c of cas) {
      await creerBoutique(c);
      attendu[calculerStatut(c, maintenant, seuil)] += 1;
    }
    const res = await statsService.lire(maintenant);
    expect(res.boutiques.par_statut).toEqual(attendu);
    expect(res.boutiques.total).toBe(cas.length);
  });
});

describe('GET /api/admin/stats', () => {
  test('refuse un non-admin', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(401);
  });

  test('comptes par statut ; une boutique bloquée compte seulement dans bloquee', async () => {
    await creerBoutique({ date_fin_essai: dans(10) });
    await creerBoutique({ date_fin_abonnement: dans(30) });
    await creerBoutique({ date_fin_abonnement: dans(3) });
    await creerBoutique({ date_fin_essai: dans(-2), date_fin_abonnement: dans(-1) });
    await creerBoutique({ date_fin_abonnement: dans(3), bloquee_par_admin: true, motif_blocage: 'Fraude', bloquee_le: new Date() });
    const res = await stats();
    expect(res.status).toBe(200);
    expect(res.body.boutiques).toEqual({ total: 5, par_statut: { essai: 1, active: 1, alerte: 1, suspendue: 1, bloquee: 1 } });
  });

  test('revenus par mois : 12 mois, courant en dernier, refus et attente ignorés', async () => {
    const b = await creerBoutique({ date_fin_essai: dans(10) });
    const valide = (montant, traite_le = new Date()) => creerAbonnement(b.id, { statut: 'valide', montant, traite_le });
    await valide(50000n);
    await valide(150000n);
    await creerAbonnement(b.id, { statut: 'refuse', montant: 99999n, traite_le: new Date() });
    await creerAbonnement(b.id, { statut: 'en_attente', montant: 77777n });
    const res = await stats();
    const revenus = res.body.revenus_par_mois;
    expect(revenus).toHaveLength(12);
    const maintenant = new Date();
    const courant = `${maintenant.getUTCFullYear()}-${String(maintenant.getUTCMonth() + 1).padStart(2, '0')}`;
    expect(revenus[11]).toEqual({ mois: courant, montant: 200000 });
    expect(revenus.slice(0, 11).every((r) => r.montant === 0)).toBe(true);
    expect([...revenus].map((r) => r.mois)).toEqual([...revenus].map((r) => r.mois).sort());
    expect(res.body.demandes_en_attente).toBe(1);
  });

  test('inscriptions par mois : 12 mois, mois vides à 0', async () => {
    await creerBoutique({});
    await creerBoutique({});
    const res = await stats();
    const ins = res.body.inscriptions_par_mois;
    expect(ins).toHaveLength(12);
    expect(ins[11].nombre).toBe(2);
    expect(ins.slice(0, 11).every((r) => r.nombre === 0)).toBe(true);
  });

  test('bientôt expirées : à 3 jours oui avec jours_restants, bloquée non', async () => {
    const proche = await creerBoutique({ nom: 'Proche', date_fin_abonnement: new Date(Date.now() + 2.5 * JOUR_MS) });
    await creerBoutique({ nom: 'Bloquee', date_fin_abonnement: dans(3), bloquee_par_admin: true, bloquee_le: new Date(), motif_blocage: 'x' });
    await creerBoutique({ nom: 'Loin', date_fin_abonnement: dans(30) });
    const essai = await creerBoutique({ nom: 'Essai proche', date_fin_essai: dans(1) });
    const res = await stats();
    expect(res.body.bientot_expirees.map((e) => e.id)).toEqual([essai.id, proche.id]);
    const e = res.body.bientot_expirees[1];
    expect(e).toMatchObject({ id: proche.id, nom: 'Proche', slug: proche.slug, statut: 'alerte', jours_restants: 3 });
    expect(res.body.bientot_expirees[0]).toMatchObject({ statut: 'essai', jours_restants: 1 });
  });

  test('totaux : produits, commandes, chiffre d\'affaires hors annulées', async () => {
    const b = await creerBoutique({ date_fin_essai: dans(10) });
    const p = await creerProduit(b.id, { prix: 1000n, stock: 50 });
    await creerCommande(b.id, { articles: [{ produit: p, quantite: 2 }] });
    await creerCommande(b.id, { statut: 'livree', articles: [{ produit: p, quantite: 1 }] });
    await creerCommande(b.id, { statut: 'annulee', articles: [{ produit: p, quantite: 5 }] });
    const res = await stats();
    expect(res.body.totaux).toEqual({ produits: 1, commandes: 3, chiffre_affaires_boutiques: 3000 });
  });
});
