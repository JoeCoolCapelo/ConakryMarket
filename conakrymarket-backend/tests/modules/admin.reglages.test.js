const request = require('supertest');
const { randomUUID } = require('crypto');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerAdmin, creerBoutique } = require('../helpers/factories');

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

const lire = () => request(app).get('/api/admin/reglages').set('Authorization', auth);
const patch = (body) => request(app).patch('/api/admin/reglages').set('Authorization', auth).send(body);

describe('accès', () => {
  test('jeton marchand : 403 ; sans jeton : 401', async () => {
    const res = await request(app).get('/api/admin/reglages').set('Authorization', jetonMarchand(await creerMarchand()));
    expect(res.status).toBe(403);
    expect((await request(app).patch('/api/admin/reglages').send({})).status).toBe(401);
  });
});

describe('contact de la plateforme', () => {
  test('modifié par l’admin (téléphone normalisé, email en minuscules) puis lu publiquement sans jeton', async () => {
    const res = await patch({ contact_adresse: '  Kaloum, Conakry ', contact_telephone: '620 11 22 33', contact_email: 'Contact@ConakryMarket.com' });
    expect(res.status).toBe(200);
    expect(res.body.reglages).toMatchObject({
      contact_adresse: 'Kaloum, Conakry', contact_telephone: '+224620112233', contact_email: 'contact@conakrymarket.com',
    });
    const pub = await request(app).get('/api/public/contact');
    expect(pub.status).toBe(200);
    expect(pub.body).toEqual({ adresse: 'Kaloum, Conakry', telephone: '+224620112233', email: 'contact@conakrymarket.com' });
    expect(pub.headers['cache-control']).toBe('no-cache');
  });

  test('non renseigné : chaînes vides ; valeurs vides acceptées', async () => {
    expect((await request(app).get('/api/public/contact')).body).toEqual({ adresse: '', telephone: '', email: '' });
    expect((await patch({ contact_adresse: '', contact_telephone: '', contact_email: '' })).status).toBe(200);
  });

  test('téléphone ou email invalide, adresse trop longue : 400', async () => {
    expect((await patch({ contact_telephone: '12345' })).status).toBe(400);
    expect((await patch({ contact_email: 'pas-un-email' })).status).toBe(400);
    expect((await patch({ contact_adresse: 'x'.repeat(201) })).status).toBe(400);
  });
});

describe('pages légales', () => {
  test('modèle par défaut lisible publiquement, sans jeton ; 404 pour une autre page', async () => {
    const cgu = await request(app).get('/api/public/pages/conditions');
    expect(cgu.status).toBe(200);
    expect(cgu.body.titre).toBe('Conditions générales');
    expect(cgu.body.texte).toContain('Les paiements ne passent pas par ConakryMarket');
    expect(cgu.headers['cache-control']).toBe('no-cache');
    const conf = await request(app).get('/api/public/pages/confidentialite');
    expect(conf.body.titre).toBe('Politique de confidentialité');
    expect((await request(app).get('/api/public/pages/toString')).status).toBe(404);
    expect((await request(app).get('/api/public/pages/autre')).status).toBe(404);
  });

  test('texte modifié par l’admin : publié aussitôt ; texte vide ou trop long refusé', async () => {
    expect((await patch({ texte_conditions: '  ## Nouvelles conditions\nTexte.  ' })).status).toBe(200);
    expect((await request(app).get('/api/public/pages/conditions')).body.texte).toBe('## Nouvelles conditions\nTexte.');
    expect((await patch({ texte_conditions: '   ' })).status).toBe(400);
    expect((await patch({ texte_confidentialite: 'x'.repeat(30001) })).status).toBe(400);
  });
});

describe('réglages', () => {
  test('GET : valeurs par défaut', async () => {
    const res = await lire();
    expect(res.status).toBe(200);
    expect(res.body.reglages).toEqual({
      duree_essai_jours: 14, seuil_alerte_jours: 7, numero_orange_money_plateforme: '', boutiques_vitrines: [],
      contact_adresse: '', contact_telephone: '', contact_email: '',
      texte_conditions: expect.stringContaining('## Objet'),
      texte_confidentialite: expect.stringContaining('## Vos droits'),
    });
  });

  test('GET : une clé absente en base prend la valeur par défaut', async () => {
    await prismaAdmin.reglagePlateforme.delete({ where: { cle: 'seuil_alerte_jours' } });
    viderCacheReglages();
    expect((await lire()).body.reglages.seuil_alerte_jours).toBe(7);
  });

  test('seuil_alerte_jours : pris en compte aussitôt (cache vidé)', async () => {
    const user = await creerMarchand();
    const starter = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Starter' } });
    await creerBoutique({
      proprietaire_id: user.id, formule_id: starter.id, statut: 'active',
      date_fin_essai: new Date(Date.now() - 30 * JOUR_MS), date_fin_abonnement: new Date(Date.now() + 8.5 * JOUR_MS),
    });
    const voir = () => request(app).get('/api/marchand/boutique').set('Authorization', jetonMarchand(user));
    expect((await voir()).headers['x-abonnement-alerte']).toBeUndefined();
    const res = await patch({ seuil_alerte_jours: 10 });
    expect(res.status).toBe(200);
    expect(res.body.reglages.seuil_alerte_jours).toBe(10);
    expect((await voir()).headers['x-abonnement-alerte']).toBe('9');
  });

  test('numéro Orange Money : stocké normalisé, demande de paiement possible ensuite', async () => {
    const res = await patch({ numero_orange_money_plateforme: '622 12 34 56' });
    expect(res.status).toBe(200);
    expect(res.body.reglages.numero_orange_money_plateforme).toBe('+224622123456');
    const ligne = await prismaAdmin.reglagePlateforme.findUniqueOrThrow({ where: { cle: 'numero_orange_money_plateforme' } });
    expect(ligne.valeur).toBe('+224622123456');

    const user = await creerMarchand();
    const starter = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Starter' } });
    const pro = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Pro' } });
    await creerBoutique({ proprietaire_id: user.id, formule_id: starter.id });
    const demande = await request(app).post('/api/marchand/abonnement/demandes').set('Authorization', jetonMarchand(user))
      .send({ formule_id: pro.id, duree: 'mensuel', reference: 'OM-12345' });
    expect(demande.status).toBe(201);
  });

  test('numéro vide accepté, numéro invalide refusé', async () => {
    expect((await patch({ numero_orange_money_plateforme: '' })).status).toBe(200);
    expect((await patch({ numero_orange_money_plateforme: '12345' })).status).toBe(400);
  });

  test.each([
    ['duree_essai_jours 0', { duree_essai_jours: 0 }],
    ['duree_essai_jours 91', { duree_essai_jours: 91 }],
    ['seuil_alerte_jours 31', { seuil_alerte_jours: 31 }],
    ['entier décimal', { seuil_alerte_jours: 1.5 }],
    ['clé inconnue', { inconnu: 1 }],
  ])('%s : 400 VALIDATION', async (_, corps) => {
    const res = await patch(corps);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('boutiques_vitrines : inconnue → 400 BOUTIQUE_INCONNUE ; valide → stockée ; doublons et plus de 12 refusés', async () => {
    const inconnu = '00000000-0000-4000-8000-000000000000';
    const res = await patch({ boutiques_vitrines: [inconnu] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BOUTIQUE_INCONNUE');
    expect(res.body.details).toEqual([inconnu]);

    const b1 = await creerBoutique();
    const b2 = await creerBoutique();
    const ok = await patch({ boutiques_vitrines: [b2.id, b1.id] });
    expect(ok.status).toBe(200);
    expect(ok.body.reglages.boutiques_vitrines).toEqual([b2.id, b1.id]);
    expect((await lire()).body.reglages.boutiques_vitrines).toEqual([b2.id, b1.id]);

    expect((await patch({ boutiques_vitrines: [b1.id, b1.id] })).status).toBe(400);
    const treize = Array.from({ length: 13 }, () => randomUUID());
    expect((await patch({ boutiques_vitrines: treize })).status).toBe(400);
    expect((await patch({ boutiques_vitrines: [] })).body.reglages.boutiques_vitrines).toEqual([]);
  });

  test('une écriture invalide n’écrit rien (transaction)', async () => {
    const res = await patch({ duree_essai_jours: 30, boutiques_vitrines: ['00000000-0000-4000-8000-000000000000'] });
    expect(res.status).toBe(400);
    expect((await lire()).body.reglages.duree_essai_jours).toBe(14);
  });
});
