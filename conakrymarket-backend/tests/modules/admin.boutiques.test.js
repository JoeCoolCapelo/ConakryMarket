const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { expressionStatut } = require('../../src/modules/admin/statutSql');
const { calculerStatut } = require('../../src/modules/boutiques/statut');
const { resetDb, disconnect } = require('../helpers/db');
const {
  jetonMarchand, creerMarchand, creerAdmin, creerBoutique, creerProduit, creerCategorie, creerCommande, creerAbonnement,
} = require('../helpers/factories');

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
const lister = (q = '') => request(app).get(`/api/admin/boutiques${q}`).set('Authorization', auth);
const fiche = (id) => request(app).get(`/api/admin/boutiques/${id}`).set('Authorization', auth);
const bloquer = (id, body) => request(app).post(`/api/admin/boutiques/${id}/bloquer`).set('Authorization', auth).send(body);
const debloquer = (id) => request(app).post(`/api/admin/boutiques/${id}/debloquer`).set('Authorization', auth).send({});
const relire = (id) => prismaAdmin.boutique.findUniqueOrThrow({ where: { id } });

async function cinqBoutiques() {
  const essai = await creerBoutique({ nom: 'Essai', date_fin_essai: dans(10) });
  const active = await creerBoutique({ nom: 'Active', date_fin_abonnement: dans(30) });
  const alerte = await creerBoutique({ nom: 'Alerte', date_fin_abonnement: dans(3) });
  const suspendue = await creerBoutique({ nom: 'Suspendue', date_fin_essai: dans(-2), date_fin_abonnement: dans(-1) });
  const bloquee = await creerBoutique({ nom: 'Bloquee', date_fin_abonnement: dans(30), bloquee_par_admin: true, motif_blocage: 'Fraude', bloquee_le: new Date() });
  return { essai, active, alerte, suspendue, bloquee };
}

describe('accès', () => {
  test('un jeton marchand reçoit 403 ACCES_INTERDIT', async () => {
    const user = await creerMarchand();
    const res = await request(app).get('/api/admin/boutiques').set('Authorization', jetonMarchand(user));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCES_INTERDIT');
  });
});

describe('expressionStatut', () => {
  test('reproduit calculerStatut aux bornes', async () => {
    const maintenant = new Date('2026-06-01T12:00:00.000Z');
    const seuil = 7;
    const cas = [
      { date_fin_abonnement: new Date(maintenant.getTime() + 7 * JOUR_MS), date_fin_essai: null },
      { date_fin_abonnement: new Date(maintenant.getTime() + 7 * JOUR_MS + 1), date_fin_essai: null },
      { date_fin_abonnement: new Date(maintenant.getTime() + 1), date_fin_essai: null },
      { date_fin_abonnement: maintenant, date_fin_essai: new Date(maintenant.getTime() + 1) },
      { date_fin_abonnement: maintenant, date_fin_essai: maintenant },
      { date_fin_abonnement: null, date_fin_essai: new Date(maintenant.getTime() + 1) },
      { date_fin_abonnement: null, date_fin_essai: null },
    ];
    for (const c of cas) {
      const b = await creerBoutique(c);
      const [{ statut }] = await prismaAdmin.$queryRaw`SELECT ${expressionStatut(maintenant, seuil)} AS statut FROM boutiques b WHERE b.id = ${b.id}::uuid`;
      expect(statut).toBe(calculerStatut(c, maintenant, seuil));
    }
  });
});

describe('GET /api/admin/boutiques', () => {
  test('chaque filtre renvoie exactement la bonne boutique ; bloquee à part', async () => {
    const b = await cinqBoutiques();
    for (const [filtre, attendue] of [['essai', b.essai], ['active', b.active], ['alerte', b.alerte], ['suspendue', b.suspendue], ['bloquee', b.bloquee]]) {
      const res = await lister(`?statut=${filtre}`);
      expect(res.status).toBe(200);
      expect(res.body.boutiques.map((x) => x.id)).toEqual([attendue.id]);
      expect(res.body.total).toBe(1);
    }
  });

  test('sans filtre : 5 boutiques, statut calculé, bloquée signalée, forme complète', async () => {
    const b = await cinqBoutiques();
    const res = await lister();
    expect(res.body).toMatchObject({ total: 5, page: 1, par_page: 20 });
    const parId = Object.fromEntries(res.body.boutiques.map((x) => [x.id, x]));
    expect(parId[b.essai.id].statut).toBe('essai');
    expect(parId[b.alerte.id].statut).toBe('alerte');
    expect(parId[b.suspendue.id].statut).toBe('suspendue');
    expect(parId[b.bloquee.id]).toMatchObject({ statut: 'active', bloquee_par_admin: true });
    expect(parId[b.active.id]).toMatchObject({
      nom: 'Active', slug: b.active.slug, formule: null, nb_produits: 0, nb_commandes: 0,
      proprietaire: { id: b.active.proprietaire_id, email: expect.any(String), nom: expect.any(String), telephone: null },
    });
  });

  test('le statut stocké périmé n’est pas utilisé', async () => {
    const b = await creerBoutique({ statut: 'active', date_fin_essai: dans(-5) });
    const res = await lister('?statut=suspendue');
    expect(res.body.boutiques.map((x) => x.id)).toEqual([b.id]);
    expect((await lister('?statut=active')).body.total).toBe(0);
  });

  test('le seuil d’alerte vient du réglage', async () => {
    await prismaAdmin.reglagePlateforme.update({ where: { cle: 'seuil_alerte_jours' }, data: { valeur: 20 } });
    viderCacheReglages();
    const b = await creerBoutique({ date_fin_abonnement: dans(15) });
    expect((await lister('?statut=alerte')).body.boutiques.map((x) => x.id)).toEqual([b.id]);
  });

  test('q trouve par email du propriétaire en majuscules, nom, slug ; % n’est pas un joker', async () => {
    const user = await creerMarchand({ email: 'proprio.unique@test.local' });
    const b = await creerBoutique({ proprietaire_id: user.id, nom: 'Chez Fatou', slug: 'chez-fatou-xyz' });
    await creerBoutique();
    expect((await lister('?q=PROPRIO.UNIQUE@TEST')).body.boutiques.map((x) => x.id)).toEqual([b.id]);
    expect((await lister('?q=chez%20FATOU')).body.total).toBe(1);
    expect((await lister('?q=fatou-xyz')).body.total).toBe(1);
    expect((await lister('?q=%25')).body.total).toBe(0);
  });

  test('pagination en SQL : total global, tri par création décroissante', async () => {
    const b1 = await creerBoutique({ cree_le: dans(-3) });
    const b2 = await creerBoutique({ cree_le: dans(-2) });
    const b3 = await creerBoutique({ cree_le: dans(-1) });
    const res = await lister('?par_page=2&page=2');
    expect(res.body).toMatchObject({ total: 3, page: 2, par_page: 2 });
    expect(res.body.boutiques.map((x) => x.id)).toEqual([b1.id]);
    expect((await lister('?par_page=2')).body.boutiques.map((x) => x.id)).toEqual([b3.id, b2.id]);
  });

  test('paramètres invalides : 400 VALIDATION', async () => {
    expect((await lister('?statut=inconnu')).status).toBe(400);
    expect((await lister(`?q=${'a'.repeat(101)}`)).status).toBe(400);
    expect((await lister('?par_page=101')).status).toBe(400);
  });
});

describe('GET /api/admin/boutiques/:id', () => {
  test('stats : chiffre d’affaires hors annulées, compteurs, demandes', async () => {
    const b = await creerBoutique({ date_fin_abonnement: dans(30) });
    const p1 = await creerProduit(b.id, { prix: 10000n });
    await creerProduit(b.id);
    await creerCategorie(b.id);
    await creerCommande(b.id, { articles: [{ produit: p1, quantite: 2 }] });
    await creerCommande(b.id, { statut: 'livree', articles: [{ produit: p1, quantite: 1 }], client: { telephone: '+224620000002' } });
    await creerCommande(b.id, { statut: 'annulee', articles: [{ produit: p1, quantite: 5 }] });
    await creerAbonnement(b.id);

    const res = await fiche(b.id);
    expect(res.status).toBe(200);
    expect(res.body.boutique).toMatchObject({
      id: b.id, nom: b.nom, statut: 'active', logo_url: null, motif_blocage: null, bloquee_le: null, reactivee_le: null,
      stats: { nb_produits: 2, nb_categories: 1, nb_commandes: 3, nb_clients: 2, chiffre_affaires: 30000 },
    });
    expect(res.body.boutique.abonnements).toHaveLength(1);
    expect(res.body.boutique.abonnements[0]).toMatchObject({ statut: 'en_attente', boutique: { id: b.id }, reference_deja_utilisee: false });
  });

  test('chiffre d’affaires nul sans commande ; au plus 10 demandes, récentes d’abord', async () => {
    const b = await creerBoutique();
    for (let i = 0; i < 12; i += 1) await creerAbonnement(b.id, { statut: 'refuse', cree_le: dans(-i - 1) });
    const res = await fiche(b.id);
    expect(res.body.boutique.stats.chiffre_affaires).toBe(0);
    expect(res.body.boutique.abonnements).toHaveLength(10);
    const dates = res.body.boutique.abonnements.map((a) => new Date(a.cree_le).getTime());
    expect(dates).toEqual([...dates].sort((x, y) => y - x));
  });

  test('inconnu : 404 BOUTIQUE_INTROUVABLE ; identifiant mal formé : 400', async () => {
    const res = await fiche('00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('BOUTIQUE_INTROUVABLE');
    expect((await fiche('pas-un-uuid')).status).toBe(400);
  });
});

describe('blocage et déblocage', () => {
  test('bloquer : marchand 403 BOUTIQUE_BLOQUEE, vitrine indisponible, suivi lisible', async () => {
    const user = await creerMarchand();
    const b = await creerBoutique({ proprietaire_id: user.id, date_fin_abonnement: dans(30) });
    const p = await creerProduit(b.id);
    const cmd = await creerCommande(b.id, { articles: [{ produit: p, quantite: 1 }] });

    const res = await bloquer(b.id, { motif: '  Contenu illicite  ' });
    expect(res.status).toBe(200);
    expect(res.body.boutique).toMatchObject({ id: b.id, bloquee_par_admin: true, motif_blocage: 'Contenu illicite', statut: 'active' });
    expect(res.body.boutique.bloquee_le).toEqual(expect.any(String));

    const marchand = await request(app).get('/api/marchand/produits').set('Authorization', jetonMarchand(user));
    expect(marchand.status).toBe(403);
    expect(marchand.body.code).toBe('BOUTIQUE_BLOQUEE');
    expect((await request(app).get(`/api/vitrine/${b.slug}`)).body.disponible).toBe(false);
    expect((await request(app).get(`/api/vitrine/${b.slug}/suivi/${cmd.jeton_suivi}`)).status).toBe(200);
  });

  test('second blocage : motif mis à jour, bloquee_le inchangé', async () => {
    const b = await creerBoutique();
    await bloquer(b.id, { motif: 'Premier motif' });
    const avant = await relire(b.id);
    const res = await bloquer(b.id, { motif: 'Second motif' });
    expect(res.status).toBe(200);
    const apres = await relire(b.id);
    expect(apres.motif_blocage).toBe('Second motif');
    expect(apres.bloquee_le).toEqual(avant.bloquee_le);
    expect(new Date(res.body.boutique.bloquee_le)).toEqual(avant.bloquee_le);
  });

  test('motif absent, trop court ou trop long : 400 ; boutique inconnue : 404', async () => {
    const b = await creerBoutique();
    expect((await bloquer(b.id, {})).status).toBe(400);
    expect((await bloquer(b.id, { motif: ' a ' })).status).toBe(400);
    expect((await bloquer(b.id, { motif: 'x'.repeat(501) })).status).toBe(400);
    expect((await bloquer(b.id, { motif: 'Valable', extra: 1 })).status).toBe(400);
    expect((await relire(b.id)).bloquee_par_admin).toBe(false);
    expect((await bloquer('00000000-0000-4000-8000-000000000000', { motif: 'Valable' })).status).toBe(404);
    expect((await debloquer('00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  test('débloquer : champs remis à zéro, abonnement expiré pendant le blocage → suspendue, abonnement lisible', async () => {
    const user = await creerMarchand();
    const b = await creerBoutique({ proprietaire_id: user.id, date_fin_essai: dans(-10), date_fin_abonnement: dans(-1), statut: 'active' });
    await bloquer(b.id, { motif: 'Litige' });
    const res = await debloquer(b.id);
    expect(res.status).toBe(200);
    expect(res.body.boutique).toEqual({ id: b.id, bloquee_par_admin: false, motif_blocage: null, bloquee_le: null, statut: 'suspendue' });
    expect((await relire(b.id)).statut).toBe('active');
    expect((await request(app).get('/api/marchand/abonnement').set('Authorization', jetonMarchand(user))).status).toBe(200);
    // idempotent
    expect((await debloquer(b.id)).status).toBe(200);
  });
});

describe('lecture seule', () => {
  test('aucune route PATCH, PUT ni DELETE sous /api/admin/boutiques', async () => {
    const b = await creerBoutique();
    for (const methode of ['patch', 'put', 'delete']) {
      const res = await request(app)[methode](`/api/admin/boutiques/${b.id}`).set('Authorization', auth).send({ nom: 'Piraté' });
      expect(res.status).toBe(404);
    }
    expect((await relire(b.id)).nom).toBe(b.nom);
  });
});
