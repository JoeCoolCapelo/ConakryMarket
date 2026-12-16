const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { resetDb, disconnect } = require('../helpers/db');

let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterAll(disconnect);

test('GET /api/public/formules sans jeton → 200, formules actives triées', async () => {
  const res = await request(app).get('/api/public/formules');
  expect(res.status).toBe(200);
  expect(res.body.formules).toHaveLength(2);
  expect(res.body.formules.map((f) => f.nom)).toEqual(['Starter', 'Pro']);
  expect(res.body.formules[1]).toMatchObject({ prix_mensuel: 150000, prix_annuel: 1500000, max_produits: null, retirer_mention: true });
  expect(Object.keys(res.body.formules[0]).sort()).toEqual(
    ['id', 'max_produits', 'nom', 'prix_annuel', 'prix_annuel_promo', 'prix_mensuel', 'prix_mensuel_promo', 'promo', 'retirer_mention']
  );
});

test('une formule inactive n’est pas listée', async () => {
  await prismaAdmin.formule.update({ where: { nom: 'Pro' }, data: { actif: false } });
  const res = await request(app).get('/api/public/formules');
  expect(res.body.formules.map((f) => f.nom)).toEqual(['Starter']);
});

test('GET /api/public/formules porte Cache-Control: public, max-age=300', async () => {
  const res = await request(app).get('/api/public/formules');
  expect(res.headers['cache-control']).toBe('public, max-age=300');
});

describe('promo de la plateforme', () => {
  const HEURE = 3600 * 1000;
  const poser = (debut, fin) => prismaAdmin.formule.update({
    where: { nom: 'Pro' },
    data: { prix_mensuel: 100000n, prix_annuel: 1000000n, promo_pourcentage: 30, promo_libelle: 'Fêtes', promo_debut: debut, promo_fin: fin },
  });

  test('promo active : prix normaux gardés, prix promo et libellé exposés', async () => {
    await poser(new Date(Date.now() - HEURE), new Date(Date.now() + HEURE));
    const pro = (await request(app).get('/api/public/formules')).body.formules.find((f) => f.nom === 'Pro');
    expect(pro).toMatchObject({
      prix_mensuel: 100000, prix_mensuel_promo: 70000, prix_annuel: 1000000, prix_annuel_promo: 700000,
      promo: { pourcentage: 30, libelle: 'Fêtes' },
    });
    expect(pro.promo.fin).toBeDefined();
  });

  test('promo expirée ou pas encore commencée : champs promo à null', async () => {
    await poser(new Date(Date.now() - 2 * HEURE), new Date(Date.now() - HEURE));
    let pro = (await request(app).get('/api/public/formules')).body.formules.find((f) => f.nom === 'Pro');
    expect(pro).toMatchObject({ prix_mensuel: 100000, prix_mensuel_promo: null, prix_annuel_promo: null, promo: null });
    await poser(new Date(Date.now() + HEURE), new Date(Date.now() + 2 * HEURE));
    pro = (await request(app).get('/api/public/formules')).body.formules.find((f) => f.nom === 'Pro');
    expect(pro).toMatchObject({ prix_mensuel_promo: null, promo: null });
  });
});
