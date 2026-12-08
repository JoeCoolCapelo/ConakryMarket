const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCategorie } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

async function marchandAvecBoutique() {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id });
  return { user, boutique, auth: jetonMarchand(user) };
}

const url = (id = '') => `/api/marchand/categories${id ? `/${id}` : ''}`;
const get = (auth) => request(app).get(url()).set('Authorization', auth);
const post = (auth, body) => request(app).post(url()).set('Authorization', auth).send(body);
const patch = (auth, id, body) => request(app).patch(url(id)).set('Authorization', auth).send(body);
const del = (auth, id) => request(app).delete(url(id)).set('Authorization', auth);
const urlImage = (id) => `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${id}/x.jpg`;

describe('création et slugs', () => {
  test('deux « Pagnes » → pagnes et pagnes-2 ; chez B le slug reste pagnes', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const r1 = await post(a.auth, { nom: 'Pagnes' });
    const r2 = await post(a.auth, { nom: 'Pagnes' });
    const r3 = await post(b.auth, { nom: 'Pagnes' });
    expect(r1.status).toBe(201);
    expect(r1.body.categorie).toMatchObject({ nom: 'Pagnes', slug: 'pagnes', ordre: 0, image_url: null, nb_produits: 0 });
    expect(r2.body.categorie.slug).toBe('pagnes-2');
    expect(r3.body.categorie.slug).toBe('pagnes');
  });

  test('nom sans caractère exploitable → slug « categorie »', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, { nom: '!!!' });
    expect(res.status).toBe(201);
    expect(res.body.categorie.slug).toBe('categorie');
  });

  test('boutique_id du corps refusé, ordre hors bornes refusé → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    for (const body of [{ nom: 'X', boutique_id: 'abc' }, { nom: '' }, { nom: 'X', ordre: 10001 }, { nom: 'X', ordre: -1 }, {}]) {
      const res = await post(auth, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    }
  });

  test('image d\'une autre boutique → 400 IMAGE_INVALIDE, image de la boutique acceptée', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const mauvaise = await post(a.auth, { nom: 'X', image_url: urlImage(b.boutique.id) });
    expect(mauvaise.status).toBe(400);
    expect(mauvaise.body.code).toBe('IMAGE_INVALIDE');
    expect(await prismaAdmin.categorie.count({ where: { boutique_id: a.boutique.id } })).toBe(0);
    const bonne = await post(a.auth, { nom: 'X', image_url: urlImage(a.boutique.id) });
    expect(bonne.status).toBe(201);
    expect(bonne.body.categorie.image_url).toBe(urlImage(a.boutique.id));
  });
});

describe('lecture', () => {
  test('trié par ordre puis nom, nb_produits compte tous les produits, sans les catégories de B', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const c2 = await creerCategorie(a.boutique.id, { nom: 'Zèbre', ordre: 1 });
    const c1 = await creerCategorie(a.boutique.id, { nom: 'Beta', ordre: 0 });
    const c0 = await creerCategorie(a.boutique.id, { nom: 'Alpha', ordre: 0 });
    await creerCategorie(b.boutique.id, { nom: 'Chez B' });
    await creerProduit(a.boutique.id, { categorie_id: c0.id });
    await creerProduit(a.boutique.id, { categorie_id: c0.id, actif: false });
    const res = await get(a.auth);
    expect(res.status).toBe(200);
    expect(res.body.categories.map((c) => c.nom)).toEqual(['Alpha', 'Beta', 'Zèbre']);
    expect(res.body.categories.map((c) => c.nb_produits)).toEqual([2, 0, 0]);
    expect(res.body.categories[0]).toEqual({
      id: c0.id, nom: 'Alpha', slug: c0.slug, ordre: 0, image_url: null, nb_produits: 2,
    });
    expect([c1.id, c2.id]).toEqual(expect.arrayContaining([res.body.categories[1].id, res.body.categories[2].id]));
  });
});

describe('modification', () => {
  test('PATCH change nom et ordre, le slug ne change pas', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const c = await creerCategorie(boutique.id, { nom: 'Ancien', slug: 'ancien' });
    await creerProduit(boutique.id, { categorie_id: c.id });
    const res = await patch(auth, c.id, { nom: 'Nouveau', ordre: 5 });
    expect(res.status).toBe(200);
    expect(res.body.categorie).toMatchObject({ id: c.id, nom: 'Nouveau', slug: 'ancien', ordre: 5, nb_produits: 1 });
  });

  test('image_url null efface l\'image', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const c = await creerCategorie(boutique.id, { image_url: urlImage(boutique.id) });
    const res = await patch(auth, c.id, { image_url: null });
    expect(res.status).toBe(200);
    expect(res.body.categorie.image_url).toBeNull();
  });

  test('PATCH sur la catégorie de B → 404, intacte ; image invalide → 400, rien modifié', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cb = await creerCategorie(b.boutique.id, { nom: 'Chez B' });
    const res = await patch(a.auth, cb.id, { nom: 'Piratée' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CATEGORIE_INTROUVABLE');
    expect((await prismaAdmin.categorie.findUnique({ where: { id: cb.id } })).nom).toBe('Chez B');

    const ca = await creerCategorie(a.boutique.id, { nom: 'Chez A' });
    const mauvaise = await patch(a.auth, ca.id, { nom: 'Changée', image_url: 'https://x.test/i.png' });
    expect(mauvaise.status).toBe(400);
    expect(mauvaise.body.code).toBe('IMAGE_INVALIDE');
    expect((await prismaAdmin.categorie.findUnique({ where: { id: ca.id } })).nom).toBe('Chez A');
  });

  test('id inconnu → 404, id non UUID → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    const inconnu = await patch(auth, '00000000-0000-4000-8000-000000000000', { nom: 'X' });
    expect(inconnu.status).toBe(404);
    expect(inconnu.body.code).toBe('CATEGORIE_INTROUVABLE');
    const invalide = await patch(auth, 'pas-un-uuid', { nom: 'X' });
    expect(invalide.status).toBe(400);
    expect(invalide.body.code).toBe('VALIDATION');
    expect((await del(auth, 'pas-un-uuid')).status).toBe(400);
  });
});

describe('suppression', () => {
  test('DELETE d\'une catégorie de 2 produits → 204, produits conservés avec categorie_id null', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const c = await creerCategorie(boutique.id);
    const p1 = await creerProduit(boutique.id, { categorie_id: c.id });
    const p2 = await creerProduit(boutique.id, { categorie_id: c.id });
    const res = await del(auth, c.id);
    expect(res.status).toBe(204);
    expect(await prismaAdmin.categorie.findUnique({ where: { id: c.id } })).toBeNull();
    const produits = await prismaAdmin.produit.findMany({ where: { id: { in: [p1.id, p2.id] } } });
    expect(produits).toHaveLength(2);
    expect(produits.every((p) => p.categorie_id === null)).toBe(true);
  });

  test('DELETE sur la catégorie de B → 404, catégorie et produits de B intacts', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cb = await creerCategorie(b.boutique.id);
    const pb = await creerProduit(b.boutique.id, { categorie_id: cb.id });
    const res = await del(a.auth, cb.id);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CATEGORIE_INTROUVABLE');
    expect(await prismaAdmin.categorie.findUnique({ where: { id: cb.id } })).not.toBeNull();
    expect((await prismaAdmin.produit.findUnique({ where: { id: pb.id } })).categorie_id).toBe(cb.id);
  });
});
