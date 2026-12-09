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
    ['id', 'max_produits', 'nom', 'prix_annuel', 'prix_mensuel', 'retirer_mention']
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
