const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { resolveBoutiqueFromSlug } = require('../../src/middlewares/resolveBoutique');
const { gardeVitrine, exigerBoutiqueDisponible } = require('../../src/middlewares/gardeVitrine');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerMoyenPaiement, creerProduit, creerCategorie } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
const dans = (n) => new Date(Date.now() + n * JOUR_MS);

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp({
    extraRoutes: (r) => {
      r.get('/t/garde/:slug', resolveBoutiqueFromSlug, gardeVitrine, exigerBoutiqueDisponible, (req, res) =>
        res.json({ ok: true })
      );
    },
  });
});
afterAll(disconnect);

const get = (slug) => request(app).get(`/api/vitrine/${slug}`);

describe('GET /api/vitrine/:slug', () => {
  test('boutique en essai : infos publiques sans champs internes', async () => {
    const b = await creerBoutique({ nom: 'Chez Mariama', ville: 'Conakry' });
    const res = await get(b.slug);
    expect(res.status).toBe(200);
    expect(res.body.disponible).toBe(true);
    expect(res.body.afficher_mention).toBe(true);
    expect(res.body.boutique.nom).toBe('Chez Mariama');
    expect(res.body.boutique.slug).toBe(b.slug);
    for (const k of ['statut', 'bloquee_par_admin', 'proprietaire_id', 'formule_id', 'date_fin_essai']) {
      expect(res.body.boutique).not.toHaveProperty(k);
    }
  });

  test('expose la personnalisation de la vitrine', async () => {
    const b = await creerBoutique({
      facebook_url: 'https://www.facebook.com/chezawa', titre_accueil: 'Bienvenue', photos_accueil: ['https://x.test/a.jpg'],
      cadrage_accueil: 'bas', horaires: '9h–19h', infos_livraison: 'Partout à Conakry', email_contact: 'a@b.gn',
    });
    const res = await get(b.slug);
    expect(res.body.boutique).toMatchObject({
      facebook_url: 'https://www.facebook.com/chezawa', instagram_url: null, titre_accueil: 'Bienvenue',
      photos_accueil: ['https://x.test/a.jpg'], cadrage_accueil: 'bas', assombrissement_accueil: 'moyen',
      horaires: '9h–19h', infos_livraison: 'Partout à Conakry', email_contact: 'a@b.gn',
    });
  });

  test('seuls les moyens de paiement actifs sont exposés', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620000001' });
    await creerMoyenPaiement(b.id, { type: 'especes_livraison', numero: null });
    await creerMoyenPaiement(b.id, { type: 'mtn_momo', numero: '+224660000001', actif: false });
    const res = await get(b.slug);
    expect(res.body.moyens_paiement).toHaveLength(2);
    expect(res.body.moyens_paiement).toEqual(
      expect.arrayContaining([
        { type: 'orange_money', numero: '+224620000001' },
        { type: 'especes_livraison', numero: null },
      ])
    );
  });

  test('sans moyen de paiement : espèces à la livraison par défaut', async () => {
    const b = await creerBoutique();
    const res = await get(b.slug);
    expect(res.body.moyens_paiement).toEqual([{ type: 'especes_livraison', numero: null }]);
  });

  test('formule avec retirer_mention → afficher_mention false', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: 'Sans mention', prix_mensuel: 1n, prix_annuel: 1n, retirer_mention: true },
    });
    const b = await creerBoutique({ formule_id: f.id });
    const res = await get(b.slug);
    expect(res.body.afficher_mention).toBe(false);
  });

  test('essai expiré (statut stocké périmé) : indisponible, sans écriture en base', async () => {
    const b = await creerBoutique({ statut: 'essai', date_fin_essai: new Date(Date.now() - JOUR_MS) });
    await creerMoyenPaiement(b.id);
    const res = await get(b.slug);
    expect(res.status).toBe(200);
    expect(res.body.disponible).toBe(false);
    expect(res.body.moyens_paiement).toEqual([]);
    const enBase = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
    expect(enBase.statut).toBe('essai');
  });

  test('boutique bloquée → indisponible', async () => {
    const b = await creerBoutique({ bloquee_par_admin: true });
    const res = await get(b.slug);
    expect(res.status).toBe(200);
    expect(res.body.disponible).toBe(false);
  });

  test('slug inconnu → 404 BOUTIQUE_INTROUVABLE', async () => {
    const res = await get('inconnue');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('BOUTIQUE_INTROUVABLE');
  });

  test('slug %00 → 404', async () => {
    const res = await get('%00');
    expect(res.status).toBe(404);
  });
});

describe('exigerBoutiqueDisponible', () => {
  test('boutique suspendue → 403 BOUTIQUE_INDISPONIBLE', async () => {
    const b = await creerBoutique({ date_fin_essai: new Date(Date.now() - JOUR_MS) });
    const res = await request(app).get(`/t/garde/${b.slug}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_INDISPONIBLE');
    expect(res.body.message).toBe('Cette boutique est temporairement indisponible.');
  });

  test('boutique active → 200', async () => {
    const b = await creerBoutique({ statut: 'active', date_fin_abonnement: dans(60) });
    const res = await request(app).get(`/t/garde/${b.slug}`);
    expect(res.status).toBe(200);
  });
});

describe('promotion dans les infos publiques', () => {
  const promo = (boutiqueId, o = {}) => prismaAdmin.promotion.create({
    data: {
      boutique_id: boutiqueId, titre: 'Soldes', pourcentage: 20, portee: 'boutique',
      debut: dans(-1), fin: dans(1), ...o,
    },
  });

  test('promo active exposée sans champs internes', async () => {
    const b = await creerBoutique();
    await promo(b.id);
    const res = await get(b.slug);
    expect(res.body.promotion).toMatchObject({ titre: 'Soldes', pourcentage: 20, portee: 'boutique', categorie: null });
    expect(res.body.promotion.fin).toBeDefined();
    expect(res.body.promotion).not.toHaveProperty('id');
  });

  test('aucune promo, promo programmée : promotion null', async () => {
    const b = await creerBoutique();
    expect((await get(b.slug)).body.promotion).toBeNull();
    await promo(b.id, { debut: dans(1), fin: dans(2) });
    expect((await get(b.slug)).body.promotion).toBeNull();
  });

  test('catégorie supprimée : promotion null', async () => {
    const b = await creerBoutique();
    const c = await creerCategorie(b.id);
    await promo(b.id, { portee: 'categorie', categorie_id: c.id });
    expect((await get(b.slug)).body.promotion.categorie).toMatchObject({ slug: c.slug });
    await prismaAdmin.categorie.delete({ where: { id: c.id } });
    expect((await get(b.slug)).body.promotion).toBeNull();
  });

  test('promo produits dont le seul produit est supprimé : promotion null', async () => {
    const b = await creerBoutique();
    const p = await creerProduit(b.id);
    const pr = await promo(b.id, { portee: 'produits' });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: pr.id, produit_id: p.id, boutique_id: b.id } });
    expect((await get(b.slug)).body.promotion).not.toBeNull();
    await prismaAdmin.produit.delete({ where: { id: p.id } });
    expect((await get(b.slug)).body.promotion).toBeNull();
  });
});
