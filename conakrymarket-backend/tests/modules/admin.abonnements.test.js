const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerAdmin, creerBoutique, creerAbonnement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
let app;
let admin;
let auth;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
  admin = await creerAdmin();
  auth = jetonMarchand(admin);
});
afterAll(disconnect);

const formule = (nom) => prismaAdmin.formule.findUniqueOrThrow({ where: { nom } });

async function boutiqueAvecDemande({ boutique = {}, demande = {} } = {}) {
  const starter = await formule('Starter');
  const user = await creerMarchand();
  const b = await creerBoutique({ proprietaire_id: user.id, formule_id: starter.id, ...boutique });
  const a = await creerAbonnement(b.id, demande);
  return { user, b, a };
}

const lister = (q = '') => request(app).get(`/api/admin/abonnements${q}`).set('Authorization', auth);
const valider = (id, body = {}) => request(app).post(`/api/admin/abonnements/${id}/valider`).set('Authorization', auth).send(body);
const refuser = (id, body) => request(app).post(`/api/admin/abonnements/${id}/refuser`).set('Authorization', auth).send(body);
const relire = (id) => prismaAdmin.boutique.findUniqueOrThrow({ where: { id } });

describe('accès', () => {
  test('un jeton marchand reçoit 403 ACCES_INTERDIT', async () => {
    const { user } = await boutiqueAvecDemande();
    const res = await request(app).get('/api/admin/abonnements').set('Authorization', jetonMarchand(user));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCES_INTERDIT');
  });
});

describe('GET /api/admin/abonnements', () => {
  test('par défaut : en attente seulement, plus ancienne d’abord, avec slug et doublon de référence', async () => {
    const x = await boutiqueAvecDemande({ demande: { reference: 'om-123 ', cree_le: new Date(Date.now() - 2 * JOUR_MS) } });
    const y = await boutiqueAvecDemande({ demande: { reference: 'OM-123', cree_le: new Date(Date.now() - 1 * JOUR_MS) } });
    const z = await boutiqueAvecDemande({ demande: { reference: 'OM-UNIQUE' } });
    await boutiqueAvecDemande({ demande: { statut: 'valide', reference: 'OM-999' } });

    const res = await lister();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 3, page: 1 });
    expect(res.body.par_page).toBeGreaterThan(0);
    expect(res.body.abonnements.map((a) => a.id)).toEqual([x.a.id, y.a.id, z.a.id]);
    expect(res.body.abonnements[0]).toMatchObject({
      boutique: { id: x.b.id, nom: x.b.nom, slug: x.b.slug }, formule: { nom: 'Starter' },
      duree: 'mensuel', statut: 'en_attente', reference_deja_utilisee: true,
    });
    expect(res.body.abonnements[1].reference_deja_utilisee).toBe(true);
    expect(res.body.abonnements[2].reference_deja_utilisee).toBe(false);
  });

  test('statut=valide : décroissant ; statut invalide : 400', async () => {
    const a = await boutiqueAvecDemande({ demande: { statut: 'valide', cree_le: new Date(Date.now() - 2 * JOUR_MS) } });
    const b = await boutiqueAvecDemande({ demande: { statut: 'valide', cree_le: new Date(Date.now() - 1 * JOUR_MS) } });
    const res = await lister('?statut=valide');
    expect(res.body.abonnements.map((x) => x.id)).toEqual([b.a.id, a.a.id]);
    expect((await lister('?statut=nimporte')).status).toBe(400);
  });
});

describe('POST valider', () => {
  test('note vide ou blanche : ignorée, note du marchand conservée', async () => {
    for (const note of ['', '   ']) {
      const { b, a } = await boutiqueAvecDemande({ boutique: {} });
      await prismaAdmin.abonnement.update({ where: { id: a.id }, data: { note: 'Note marchand' } });
      const res = await valider(a.id, { note });
      expect(res.status).toBe(200);
      expect(res.body.abonnement.note).toBe('Note marchand');
      expect(res.body.abonnement.note_admin).toBeNull();
      expect((await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: a.id } })).note).toBe('Note marchand');
      expect(b.id).toBeTruthy();
    }
  });

  test('validation avec note : note admin séparée de celle du marchand, traite_le rempli', async () => {
    const { a } = await boutiqueAvecDemande();
    await prismaAdmin.abonnement.update({ where: { id: a.id }, data: { note: 'payé ce matin' } });
    const res = await valider(a.id, { note: 'Reçu vérifié' });
    expect(res.status).toBe(200);
    expect(res.body.abonnement).toMatchObject({ note: 'payé ce matin', note_admin: 'Reçu vérifié' });
    const ligne = await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: a.id } });
    expect(ligne.note).toBe('payé ce matin');
    expect(ligne.traite_le).toBeInstanceOf(Date);
  });

  test('boutique suspendue : réactivée pour 1 mois, reactivee_le posé, accès rétabli', async () => {
    const { user, b, a } = await boutiqueAvecDemande({
      boutique: { statut: 'suspendue', date_fin_essai: new Date(Date.now() - 20 * JOUR_MS), date_fin_abonnement: new Date(Date.now() - 10 * JOUR_MS) },
    });
    expect((await request(app).get('/api/marchand/produits').set('Authorization', jetonMarchand(user))).status).toBe(403);

    const avant = Date.now();
    const res = await valider(a.id, { note: 'Reçu OK' });
    expect(res.status).toBe(200);
    expect(res.body.abonnement).toMatchObject({ id: a.id, statut: 'valide', valide_par: admin.id, note_admin: 'Reçu OK' });
    expect(res.body.abonnement.traite_le).toBeTruthy();
    expect(res.body.boutique).toMatchObject({ id: b.id, statut: 'active', formule_id: b.formule_id });

    const apres = await relire(b.id);
    expect(apres.statut).toBe('active');
    expect(apres.reactivee_le).not.toBeNull();
    const attendu = new Date(avant);
    attendu.setUTCMonth(attendu.getUTCMonth() + 1);
    expect(Math.abs(apres.date_fin_abonnement - attendu)).toBeLessThan(MINUTE_MS);
    expect((await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: a.id } })).valide_par).toBe(admin.id);

    expect((await request(app).get('/api/marchand/produits').set('Authorization', jetonMarchand(user))).status).toBe(200);
  });

  test('renouvellement d’une boutique en alerte : ancienne échéance + 1 mois, reactivee_le intact', async () => {
    const fin = new Date(Date.now() + 5 * JOUR_MS);
    const { b, a } = await boutiqueAvecDemande({ boutique: { statut: 'alerte', date_fin_abonnement: fin } });
    const res = await valider(a.id);
    expect(res.status).toBe(200);
    const apres = await relire(b.id);
    const attendu = new Date(fin);
    attendu.setUTCMonth(attendu.getUTCMonth() + 1, Math.min(fin.getUTCDate(), new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() + 2, 0)).getUTCDate()));
    expect(Math.abs(apres.date_fin_abonnement - attendu)).toBeLessThan(MINUTE_MS);
    expect(apres.reactivee_le).toBeNull();
    expect(apres.statut).toBe('active');
  });

  test('changement de formule : formule_id changé, période depuis maintenant', async () => {
    const pro = await formule('Pro');
    const { b, a } = await boutiqueAvecDemande({
      boutique: { statut: 'active', date_fin_abonnement: new Date(Date.now() + 40 * JOUR_MS) },
      demande: { formule_id: pro.id },
    });
    const avant = Date.now();
    const res = await valider(a.id);
    expect(res.status).toBe(200);
    const apres = await relire(b.id);
    expect(apres.formule_id).toBe(pro.id);
    const attendu = new Date(avant);
    attendu.setUTCMonth(attendu.getUTCMonth() + 1);
    expect(Math.abs(apres.date_fin_abonnement - attendu)).toBeLessThan(MINUTE_MS);
    const demande = await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: a.id } });
    expect(Math.abs(demande.date_debut - avant)).toBeLessThan(MINUTE_MS);
  });

  test('deux validations simultanées : 200 puis 409, prolongation unique', async () => {
    const fin = new Date(Date.now() + 40 * JOUR_MS);
    const { b, a } = await boutiqueAvecDemande({ boutique: { statut: 'active', date_fin_abonnement: fin } });
    const res = await Promise.all([valider(a.id), valider(a.id)]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(res.find((r) => r.status === 409).body.code).toBe('DEMANDE_DEJA_TRAITEE');
    const apres = await relire(b.id);
    const attendu = new Date(fin);
    attendu.setUTCMonth(attendu.getUTCMonth() + 1);
    expect(Math.abs(apres.date_fin_abonnement - attendu)).toBeLessThan(MINUTE_MS);
  });

  test('id inconnu : 404 ABONNEMENT_INTROUVABLE ; id invalide : 400', async () => {
    const res = await valider('00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ABONNEMENT_INTROUVABLE');
    expect((await valider('pas-un-uuid')).status).toBe(400);
  });
});

describe('POST refuser', () => {
  test('sans note : 400', async () => {
    const { a } = await boutiqueAvecDemande();
    expect((await refuser(a.id, {})).status).toBe(400);
    expect((await refuser(a.id, { note: 'ab' })).status).toBe(400);
  });

  test('la note admin reste séparée de celle du marchand et traite_le est rempli', async () => {
    const { a } = await boutiqueAvecDemande();
    await prismaAdmin.abonnement.update({ where: { id: a.id }, data: { note: 'payé ce matin' } });
    const res = await refuser(a.id, { note: 'Référence introuvable' });
    expect(res.status).toBe(200);
    expect(res.body.abonnement).toMatchObject({ note: 'payé ce matin', note_admin: 'Référence introuvable' });
    const ligne = await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: a.id } });
    expect(ligne.note).toBe('payé ce matin');
    expect(ligne.note_admin).toBe('Référence introuvable');
    expect(ligne.traite_le).toBeInstanceOf(Date);
  });

  test('refus : demande refusée, boutique inchangée, nouvelle demande possible', async () => {
    const { user, b, a } = await boutiqueAvecDemande();
    const res = await refuser(a.id, { note: 'Paiement introuvable' });
    expect(res.status).toBe(200);
    expect(res.body.abonnement).toMatchObject({ id: a.id, statut: 'refuse', valide_par: admin.id });
    const apres = await relire(b.id);
    expect(apres.date_fin_abonnement).toEqual(b.date_fin_abonnement);
    expect(apres.statut).toBe(b.statut);
    expect(apres.formule_id).toBe(b.formule_id);

    await prismaAdmin.reglagePlateforme.update({ where: { cle: 'numero_orange_money_plateforme' }, data: { valeur: '+224620000099' } });
    viderCacheReglages();
    const pro = await formule('Pro');
    const nouvelle = await request(app).post('/api/marchand/abonnement/demandes').set('Authorization', jetonMarchand(user))
      .send({ formule_id: pro.id, duree: 'mensuel', reference: 'OM-NOUVELLE' });
    expect(nouvelle.status).toBe(201);
  });

  test('valider après un refus : 409 DEMANDE_DEJA_TRAITEE ; refuser un id inconnu : 404', async () => {
    const { a } = await boutiqueAvecDemande();
    await refuser(a.id, { note: 'Refusé' });
    const res = await valider(a.id);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DEMANDE_DEJA_TRAITEE');
    expect((await refuser(a.id, { note: 'Encore' })).status).toBe(409);
    expect((await refuser('00000000-0000-4000-8000-000000000000', { note: 'Inconnu' })).status).toBe(404);
  });
});
