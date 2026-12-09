const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerAdmin } = require('../helpers/factories');

let app;
let auth;

beforeEach(async () => {
  await resetDb();
  app = createApp();
  auth = jetonMarchand(await creerAdmin());
});
afterAll(disconnect);

const lister = (q = '') => request(app).get(`/api/admin/notifications${q}`).set('Authorization', auth);
const renvoyer = (id) => request(app).post(`/api/admin/notifications/${id}/renvoyer`).set('Authorization', auth).send({});
const creerLigne = (data = {}) => prismaAdmin.notification.create({
  data: { type: 'commande.creee', destinataire_email: 'client@test.local', sujet: 'Sujet', contenu: 'Secret', contenu_html: '<p>Secret</p>', ...data },
});
const relire = (id) => prismaAdmin.notification.findUniqueOrThrow({ where: { id } });

test('un jeton marchand reçoit 403', async () => {
  const res = await request(app).get('/api/admin/notifications').set('Authorization', jetonMarchand(await creerMarchand()));
  expect(res.status).toBe(403);
  expect(res.body.code).toBe('ACCES_INTERDIT');
});

describe('liste', () => {
  test('filtrée par echec, sans contenu, destinataire = adresse ou rôle', async () => {
    await creerLigne({ statut: 'envoye', envoye_le: new Date() });
    const e1 = await creerLigne({ statut: 'echec', tentatives: 4, erreur: 'Brevo a répondu 503', cree_le: new Date(Date.now() - 60_000) });
    const e2 = await creerLigne({ statut: 'echec', destinataire_email: null, destinataire_role: 'admin', type: 'abonnement.paiement_soumis' });
    const res = await lister('?statut=echec');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 2, page: 1, par_page: 20 });
    expect(res.body.notifications.map((n) => n.id)).toEqual([e2.id, e1.id]);
    expect(res.body.notifications[1]).toEqual({
      id: e1.id, type: 'commande.creee', destinataire: 'client@test.local', sujet: 'Sujet', statut: 'echec',
      tentatives: 4, erreur: 'Brevo a répondu 503', cree_le: e1.cree_le.toISOString(), envoye_le: null, sensible: false,
    });
    expect(res.body.notifications[0].destinataire).toBe('admin');
    expect(JSON.stringify(res.body)).not.toContain('Secret');
  });

  test("destinataire utilisateur : son adresse actuelle ; filtre par type et pagination", async () => {
    const m = await creerMarchand({ email: 'marchand@test.local' });
    await creerLigne({ destinataire_email: null, destinataire_utilisateur_id: m.id, type: 'abonnement.valide' });
    await creerLigne({ type: 'commande.creee' });
    const res = await lister('?type=abonnement.valide&par_page=1');
    expect(res.body.total).toBe(1);
    expect(res.body.notifications[0].destinataire).toBe('marchand@test.local');
    expect((await lister('?par_page=1&page=2')).body).toMatchObject({ total: 2, page: 2, par_page: 1 });
  });

  test('expose sensible (le front masque « Renvoyer » sur ces lignes)', async () => {
    const s = await creerLigne({ statut: 'echec', sensible: true, type: 'auth.mot_de_passe_oublie' });
    const res = await lister('?statut=echec');
    expect(res.body.notifications.find((n) => n.id === s.id).sensible).toBe(true);
  });

  test('statut inconnu → 400 VALIDATION', async () => {
    const res = await lister('?statut=perdu');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });
});

describe('renvoyer', () => {
  test('une ligne en echec repasse en_attente, tentatives 0, essai immédiat', async () => {
    const l = await creerLigne({ statut: 'echec', tentatives: 4, erreur: 'Brevo a répondu 503', prochain_essai_le: new Date(Date.now() - 3_600_000) });
    const avant = Date.now();
    const res = await renvoyer(l.id);
    expect(res.status).toBe(200);
    expect(res.body.notification).toMatchObject({ id: l.id, statut: 'en_attente', tentatives: 0 });
    const r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'en_attente', tentatives: 0, erreur: null });
    expect(r.prochain_essai_le.getTime()).toBeGreaterThanOrEqual(avant - 1000);
  });

  test('une ligne envoye → 409 NOTIFICATION_NON_RENVOYABLE', async () => {
    const l = await creerLigne({ statut: 'envoye', envoye_le: new Date() });
    const res = await renvoyer(l.id);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NOTIFICATION_NON_RENVOYABLE');
    expect((await relire(l.id)).statut).toBe('envoye');
  });

  test('une ligne sensible en echec → 409', async () => {
    const l = await creerLigne({ statut: 'echec', sensible: true, contenu: '[contenu supprimé]' });
    expect((await renvoyer(l.id)).status).toBe(409);
    expect((await relire(l.id)).statut).toBe('echec');
  });

  test('id inconnu → 404', async () => {
    const res = await renvoyer('00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOTIFICATION_INTROUVABLE');
  });
});
