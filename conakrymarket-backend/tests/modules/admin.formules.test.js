const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerAdmin, creerBoutique, creerAbonnement } = require('../helpers/factories');

let app;
let auth;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
  auth = jetonMarchand(await creerAdmin());
});
afterAll(disconnect);

const formule = (nom) => prismaAdmin.formule.findUniqueOrThrow({ where: { nom } });
const lister = () => request(app).get('/api/admin/formules').set('Authorization', auth);
const creer = (body) => request(app).post('/api/admin/formules').set('Authorization', auth).send(body);
const modifier = (id, body) => request(app).patch(`/api/admin/formules/${id}`).set('Authorization', auth).send(body);
const business = (extra = {}) => ({ nom: 'Business', prix_mensuel: 300000, prix_annuel: 3000000, max_produits: null, ...extra });

describe('accès', () => {
  test('jeton marchand : 403 ; sans jeton : 401', async () => {
    const res = await request(app).get('/api/admin/formules').set('Authorization', jetonMarchand(await creerMarchand()));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCES_INTERDIT');
    expect((await request(app).get('/api/admin/formules')).status).toBe(401);
  });
});

describe('GET /api/admin/formules', () => {
  test('Starter puis Pro, avec nb_boutiques', async () => {
    const inscription = await request(app).post('/api/auth/inscription').send({
      nom: 'Awa Camara', email: 'awa@mail.com', telephone: '+224620000000', mot_de_passe: 'motdepasse123', boutique: { nom: 'Chez Fanta' },
    });
    expect(inscription.status).toBe(201);
    const res = await lister();
    expect(res.status).toBe(200);
    expect(res.body.formules.map((f) => f.nom)).toEqual(['Starter', 'Pro']);
    expect(res.body.formules[0]).toMatchObject({
      nom: 'Starter', prix_mensuel: 50000, prix_annuel: 500000, max_produits: 30, actif: true, ordre: 1, nb_boutiques: 1,
    });
    expect(res.body.formules[1]).toMatchObject({ nom: 'Pro', max_produits: null, retirer_mention: true, nb_boutiques: 0 });
  });
});

describe('POST /api/admin/formules', () => {
  test('crée une formule, visible dans la liste publique', async () => {
    const res = await creer(business({ prix_mensuel: '300000' })); // prix accepté en chaîne de chiffres
    expect(res.status).toBe(201);
    expect(res.body.formule).toMatchObject({
      nom: 'Business', prix_mensuel: 300000, prix_annuel: 3000000, max_produits: null,
      retirer_mention: false, domaine_perso: false, actif: true, ordre: 0, nb_boutiques: 0,
    });
    const pub = await request(app).get('/api/public/formules');
    expect(pub.body.formules.map((f) => f.nom)).toContain('Business');
  });

  test('nom déjà pris (sans casse) : 409 FORMULE_EXISTANTE', async () => {
    const res = await creer(business({ nom: 'starter' }));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('FORMULE_EXISTANTE');
    expect((await creer(business({ nom: '  PRO ' }))).body.code).toBe('FORMULE_EXISTANTE');
  });

  test('créations simultanées « Business » / « business » : une seule réussit', async () => {
    const [a, b] = await Promise.all([creer(business({ nom: 'Business' })), creer(business({ nom: 'business' }))]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect([a, b].find((r) => r.status === 409).body.code).toBe('FORMULE_EXISTANTE');
    expect(await prismaAdmin.formule.count()).toBe(3);
  });

  test.each([
    ['prix négatif', { prix_mensuel: -1 }],
    ['prix décimal', { prix_annuel: 1.5 }],
    ['prix trop grand', { prix_mensuel: 100000001 }],
    ['max_produits 0', { max_produits: 0 }],
    ['ordre hors bornes', { ordre: 1001 }],
    ['nom trop court', { nom: 'A' }],
    ['champ inconnu', { couleur: 'rouge' }],
  ])('%s : 400 VALIDATION', async (_, extra) => {
    const res = await creer(business(extra));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(await prismaAdmin.formule.count()).toBe(2);
  });
});

describe('PATCH /api/admin/formules/:id', () => {
  test('modifie des champs ; identifiant inconnu : 404 ; corps vide : 400 ; renommage en doublon : 409', async () => {
    const pro = await formule('Pro');
    const ok = await modifier(pro.id, { prix_mensuel: 160000, ordre: 5, domaine_perso: true });
    expect(ok.status).toBe(200);
    expect(ok.body.formule).toMatchObject({ nom: 'Pro', prix_mensuel: 160000, ordre: 5, domaine_perso: true });
    const inconnu = await modifier('00000000-0000-4000-8000-000000000000', { ordre: 1 });
    expect(inconnu.status).toBe(404);
    expect(inconnu.body.code).toBe('FORMULE_INTROUVABLE');
    expect((await modifier(pro.id, {})).status).toBe(400);
    const doublon = await modifier(pro.id, { nom: 'STARTER' });
    expect(doublon.status).toBe(409);
    expect(doublon.body.code).toBe('FORMULE_EXISTANTE');
    expect((await modifier(pro.id, { nom: 'pro' })).status).toBe(200);
  });

  test('dernière formule active : 409 DERNIERE_FORMULE_ACTIVE, inscription toujours possible', async () => {
    const starter = await formule('Starter');
    const pro = await formule('Pro');
    expect((await modifier(starter.id, { actif: false })).status).toBe(200);
    const res = await modifier(pro.id, { actif: false });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DERNIERE_FORMULE_ACTIVE');
    const inscription = await request(app).post('/api/auth/inscription').send({
      nom: 'Awa Camara', email: 'awa@mail.com', telephone: '+224620000000', mot_de_passe: 'motdepasse123', boutique: { nom: 'Chez Fanta' },
    });
    expect(inscription.status).toBe(201);
    expect((await prismaAdmin.boutique.findFirstOrThrow()).formule_id).toBe(pro.id);
  });

  test('désactivations simultanées des deux dernières : une seule réussit', async () => {
    const starter = await formule('Starter');
    const pro = await formule('Pro');
    const [a, b] = await Promise.all([modifier(starter.id, { actif: false }), modifier(pro.id, { actif: false })]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await prismaAdmin.formule.count({ where: { actif: true } })).toBe(1);
  });

  test('changer le prix ne change pas le montant d’une demande en attente', async () => {
    const pro = await formule('Pro');
    const b = await creerBoutique({ formule_id: pro.id });
    const demande = await creerAbonnement(b.id, { formule_id: pro.id });
    expect(demande.montant).toBe(150000n);
    expect((await modifier(pro.id, { prix_mensuel: 100000 })).status).toBe(200);
    const res = await request(app).post(`/api/admin/abonnements/${demande.id}/valider`).set('Authorization', auth).send({});
    expect(res.status).toBe(200);
    expect((await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: demande.id } })).montant).toBe(150000n);
  });
});

describe('promo sur une formule', () => {
  const HEURE = 3600 * 1000;
  const promo = (extra = {}) => ({
    pourcentage: 30, libelle: ' Fêtes ', debut: new Date(Date.now() - HEURE).toISOString(), fin: new Date(Date.now() + HEURE).toISOString(), ...extra,
  });

  test('pose une promo, la liste admin la renvoie brute, null la retire', async () => {
    const pro = await formule('Pro');
    const res = await modifier(pro.id, { promo: promo() });
    expect(res.status).toBe(200);
    expect(res.body.formule.promo).toMatchObject({ pourcentage: 30, libelle: 'Fêtes' });
    const ligne = await formule('Pro');
    expect(ligne).toMatchObject({ promo_pourcentage: 30, promo_libelle: 'Fêtes' });
    const liste = (await lister()).body.formules.find((f) => f.nom === 'Pro');
    expect(liste.promo).toMatchObject({ pourcentage: 30, libelle: 'Fêtes' });

    const retire = await modifier(pro.id, { promo: null });
    expect(retire.status).toBe(200);
    expect(retire.body.formule.promo).toBeNull();
    expect(await formule('Pro')).toMatchObject({ promo_pourcentage: null, promo_libelle: null, promo_debut: null, promo_fin: null });
  });

  test('la liste admin garde une promo expirée', async () => {
    const pro = await formule('Pro');
    await modifier(pro.id, { promo: promo() });
    await prismaAdmin.formule.update({ where: { id: pro.id }, data: { promo_fin: new Date(Date.now() - 1000) } });
    const liste = (await lister()).body.formules.find((f) => f.nom === 'Pro');
    expect(liste.promo).toMatchObject({ pourcentage: 30 });
  });

  test.each([
    ['pourcentage 3', { pourcentage: 3 }],
    ['pourcentage 91', { pourcentage: 91 }],
    ['pourcentage décimal', { pourcentage: 10.5 }],
    ['libellé trop long', { libelle: 'x'.repeat(41) }],
    ['fin avant début', { fin: new Date(Date.now() - 2 * HEURE).toISOString() }],
    ['durée > 90 jours', { fin: new Date(Date.now() + 100 * 24 * HEURE).toISOString() }],
  ])('refuse : %s → 400', async (_nom, extra) => {
    const pro = await formule('Pro');
    const res = await modifier(pro.id, { promo: promo(extra) });
    expect(res.status).toBe(400);
    expect(await formule('Pro')).toMatchObject({ promo_pourcentage: null });
  });
});
