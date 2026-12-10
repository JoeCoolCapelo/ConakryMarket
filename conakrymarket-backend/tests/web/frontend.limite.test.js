const path = require('path');
process.env.FRONTEND_DIST = path.join(__dirname, '..', 'fixtures', 'dist');
process.env.FRONTEND_URL = 'https://conakrymarket.test';
process.env.RATE_LIMIT_VITRINE_MAX = '3';
const request = require('supertest');
const { createApp } = require('../../src/app');
const { disconnect } = require('../helpers/db');

afterAll(disconnect);

test('les pages /b/:slug sont limitées par IP ; le reste du site ne l’est pas', async () => {
  const app = createApp();
  for (let i = 0; i < 3; i++) {
    expect((await request(app).get('/b/une-boutique')).status).toBe(200);
  }
  const bloquee = await request(app).get('/b/une-boutique/produits');
  expect(bloquee.status).toBe(429);
  expect(bloquee.body.code).toBe('TROP_DE_REQUETES');
  expect((await request(app).get('/dashboard')).status).toBe(200);
  expect((await request(app).get('/assets/app-test.js')).status).toBe(200);
});
