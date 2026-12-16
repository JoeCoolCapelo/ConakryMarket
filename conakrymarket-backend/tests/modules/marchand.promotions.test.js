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

const JOUR = 24 * 60 * 60 * 1000;
const dans = (jours) => new Date(Date.now() + jours * JOUR).toISOString();
const url = (id = '') => `/api/marchand/promotions${id ? `/${id}` : ''}`;
const get = (auth) => request(app).get(url()).set('Authorization', auth);
const post = (auth, body) => request(app).post(url()).set('Authorization', auth).send(body);
const patch = (auth, id, body) => request(app).patch(url(id)).set('Authorization', auth).send(body);
const arreter = (auth, id) => request(app).post(`${url(id)}/arreter`).set('Authorization', auth);
const del = (auth, id) => request(app).delete(url(id)).set('Authorization', auth);
const base = (extra = {}) => ({ titre: 'Soldes', pourcentage: 20, portee: 'boutique', fin: dans(7), ...extra });

describe('création', () => {
  test('portée boutique → 201, en cours, debut = maintenant', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, base());
    expect(res.status).toBe(201);
    expect(res.body.promotion).toMatchObject({
      titre: 'Soldes', pourcentage: 20, portee: 'boutique', categorie: null, produit_ids: [], actif: true, etat: 'en_cours',
    });
  });

  test('début futur → programmée', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, base({ debut: dans(2), fin: dans(5) }));
    expect(res.status).toBe(201);
    expect(res.body.promotion.etat).toBe('programmee');
  });

  test('portée catégorie et portée produits', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const cat = await creerCategorie(boutique.id, { nom: 'Pagnes' });
    const p1 = await creerProduit(boutique.id);
    const p2 = await creerProduit(boutique.id);
    const r1 = await post(auth, base({ portee: 'categorie', categorie_id: cat.id, debut: dans(1), fin: dans(2) }));
    expect(r1.status).toBe(201);
    expect(r1.body.promotion.categorie).toEqual({ id: cat.id, nom: 'Pagnes' });
    const r2 = await post(auth, base({ portee: 'produits', produit_ids: [p1.id, p2.id, p1.id], debut: dans(3), fin: dans(4) }));
    expect(r2.status).toBe(201);
    expect(r2.body.promotion.produit_ids.sort()).toEqual([p1.id, p2.id].sort());
  });

  test('chevauchement → 409 ; après arrêt de la première, la seconde passe', async () => {
    const { auth } = await marchandAvecBoutique();
    const premiere = await post(auth, base());
    const refus = await post(auth, base({ titre: 'Autre' }));
    expect(refus.status).toBe(409);
    expect(refus.body.code).toBe('PROMO_CHEVAUCHEMENT');
    const stop = await arreter(auth, premiere.body.promotion.id);
    expect(stop.status).toBe(200);
    expect(stop.body.promotion).toMatchObject({ actif: false, etat: 'terminee' });
    expect((await post(auth, base({ titre: 'Autre' }))).status).toBe(201);
  });

  test('catégorie absente, produit d\'une autre boutique, 51 produits → 400 VALIDATION', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const catB = await creerCategorie(b.boutique.id);
    const prodB = await creerProduit(b.boutique.id);
    const prodA = await creerProduit(a.boutique.id);
    const cas = [
      base({ portee: 'categorie' }),
      base({ portee: 'categorie', categorie_id: catB.id }),
      base({ portee: 'produits', produit_ids: [] }),
      base({ portee: 'produits', produit_ids: [prodA.id, prodB.id] }),
      base({ portee: 'produits', produit_ids: Array.from({ length: 51 }, () => prodA.id.replace(/.$/, 'a')) }),
      base({ categorie_id: catB.id }),
    ];
    for (const body of cas) {
      const res = await post(a.auth, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.erreurs[0]).toEqual({ champ: expect.stringMatching(/^body\./), message: expect.any(String) });
    }
    expect(await prismaAdmin.promotion.count()).toBe(0);
  });

  test('pourcentage, durée, dates et titre invalides → 400 VALIDATION sur le bon champ', async () => {
    const { auth } = await marchandAvecBoutique();
    const cas = [
      [base({ pourcentage: 95 }), 'body.pourcentage'],
      [base({ pourcentage: 4 }), 'body.pourcentage'],
      [base({ pourcentage: 12.5 }), 'body.pourcentage'],
      [base({ fin: dans(91) }), 'body.fin'],
      [base({ debut: dans(3), fin: dans(2) }), 'body.fin'],
      [base({ fin: dans(-1) }), 'body.fin'],
      [base({ titre: 'x' }), 'body.titre'],
      [base({ titre: 'x'.repeat(61) }), 'body.titre'],
      [base({ boutique_id: 'abc' }), 'body'],
    ];
    for (const [body, champ] of cas) {
      const res = await post(auth, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
      expect(res.body.erreurs.map((e) => e.champ)).toContain(champ);
    }
    expect((await post(auth, base({ fin: dans(89) }))).status).toBe(201);
  });
});

describe('lecture', () => {
  test('tri debut desc, pas les promos de B, au plus 10 terminées', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const maintenant = Date.now();
    const donnees = (i, extra) => ({ boutique_id: a.boutique.id, titre: `P${i}`, pourcentage: 10, portee: 'boutique', ...extra });
    for (let i = 0; i < 12; i += 1) {
      await prismaAdmin.promotion.create({
        data: donnees(i, { debut: new Date(maintenant - (30 + i) * JOUR), fin: new Date(maintenant - (20 + i) * JOUR) }),
      });
    }
    await prismaAdmin.promotion.create({ data: donnees('prog', { debut: new Date(maintenant + 2 * JOUR), fin: new Date(maintenant + 3 * JOUR) }) });
    await prismaAdmin.promotion.create({ data: donnees('cours', { debut: new Date(maintenant - JOUR), fin: new Date(maintenant + JOUR) }) });
    await prismaAdmin.promotion.create({
      data: { ...donnees('B', {}), boutique_id: b.boutique.id, debut: new Date(maintenant - JOUR), fin: new Date(maintenant + JOUR) },
    });
    const res = await get(a.auth);
    expect(res.status).toBe(200);
    const liste = res.body.promotions;
    expect(liste).toHaveLength(12);
    expect(liste.map((p) => p.titre).slice(0, 4)).toEqual(['Pprog', 'Pcours', 'P0', 'P1']);
    expect(liste[0].etat).toBe('programmee');
    expect(liste[1].etat).toBe('en_cours');
    expect(liste.filter((p) => p.etat === 'terminee')).toHaveLength(10);
    // Les 2 plus anciennes terminées (P10, P11) sont écartées.
    const titres = liste.map((p) => p.titre);
    expect(titres).not.toContain('P10');
    expect(titres).not.toContain('P11');
    expect(titres).toContain('P9');
  });

  test('catégorie supprimée ou produits supprimés → terminée', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const cat = await creerCategorie(boutique.id);
    const prod = await creerProduit(boutique.id);
    const r1 = await post(auth, base({ portee: 'categorie', categorie_id: cat.id, fin: dans(1) }));
    expect((await post(auth, base({ portee: 'produits', produit_ids: [prod.id], debut: dans(2), fin: dans(3) }))).status).toBe(201);
    await prismaAdmin.categorie.delete({ where: { id: cat.id } });
    await prismaAdmin.produit.delete({ where: { id: prod.id } });
    const liste = (await get(auth)).body.promotions;
    expect(liste.map((p) => p.etat)).toEqual(['terminee', 'terminee']);
    expect(liste.find((p) => p.id === r1.body.promotion.id).categorie).toBeNull();
  });
});

describe('promo vidée par une suppression', () => {
  test('catégorie supprimée : une nouvelle promo sur la même période passe (201)', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const cat = await creerCategorie(boutique.id);
    expect((await post(auth, base({ portee: 'categorie', categorie_id: cat.id }))).status).toBe(201);
    await prismaAdmin.categorie.delete({ where: { id: cat.id } });
    expect((await post(auth, base({ titre: 'Nouvelle' }))).status).toBe(201);
  });

  test('tous les produits supprimés : une nouvelle promo sur la même période passe (201)', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const prod = await creerProduit(boutique.id);
    expect((await post(auth, base({ portee: 'produits', produit_ids: [prod.id] }))).status).toBe(201);
    await prismaAdmin.produit.delete({ where: { id: prod.id } });
    expect((await post(auth, base({ titre: 'Nouvelle' }))).status).toBe(201);
  });
});

describe('modification, arrêt, suppression', () => {
  test('PATCH avec un produit d\'une autre boutique → 400 VALIDATION', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const prodB = await creerProduit(b.boutique.id);
    const { id } = (await post(a.auth, base({ debut: dans(2), fin: dans(4) }))).body.promotion;
    const res = await patch(a.auth, id, { portee: 'produits', produit_ids: [prodB.id] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.erreurs[0].champ).toBe('body.produit_ids');
  });

  test('PATCH d\'une promo en cours → 409 PROMO_NON_MODIFIABLE ; DELETE aussi', async () => {
    const { auth } = await marchandAvecBoutique();
    const { id } = (await post(auth, base())).body.promotion;
    const res = await patch(auth, id, { titre: 'Nouveau' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PROMO_NON_MODIFIABLE');
    expect((await del(auth, id)).status).toBe(409);
  });

  test('PATCH d\'une programmée (ne chevauche qu\'elle-même) → 200 ; changement de portée', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const cat = await creerCategorie(boutique.id);
    const prod = await creerProduit(boutique.id);
    const { id } = (await post(auth, base({ portee: 'categorie', categorie_id: cat.id, debut: dans(2), fin: dans(4) }))).body.promotion;
    const r1 = await patch(auth, id, { titre: 'Renommée', pourcentage: 30, fin: dans(5) });
    expect(r1.status).toBe(200);
    expect(r1.body.promotion).toMatchObject({ titre: 'Renommée', pourcentage: 30, etat: 'programmee' });
    expect(r1.body.promotion.categorie.id).toBe(cat.id);
    const r2 = await patch(auth, id, { portee: 'produits', produit_ids: [prod.id] });
    expect(r2.status).toBe(200);
    expect(r2.body.promotion).toMatchObject({ portee: 'produits', categorie: null, produit_ids: [prod.id] });
    const r3 = await patch(auth, id, { portee: 'boutique' });
    expect(r3.body.promotion).toMatchObject({ portee: 'boutique', produit_ids: [] });
    expect(await prismaAdmin.promotionProduit.count()).toBe(0);
  });

  test('PATCH incohérent ou chevauchant → 400 / 409', async () => {
    const { auth } = await marchandAvecBoutique();
    await post(auth, base({ debut: dans(10), fin: dans(20) }));
    const { id } = (await post(auth, base({ debut: dans(2), fin: dans(4) }))).body.promotion;
    expect((await patch(auth, id, { portee: 'categorie' })).status).toBe(400);
    expect((await patch(auth, id, { fin: dans(-1) })).status).toBe(400);
    const chev = await patch(auth, id, { fin: dans(15) });
    expect(chev.status).toBe(409);
    expect(chev.body.code).toBe('PROMO_CHEVAUCHEMENT');
  });

  test('DELETE d\'une programmée → 204 ; arrêt d\'une terminée → 409', async () => {
    const { auth } = await marchandAvecBoutique();
    const { id } = (await post(auth, base({ debut: dans(2), fin: dans(4) }))).body.promotion;
    expect((await del(auth, id)).status).toBe(204);
    expect(await prismaAdmin.promotion.count()).toBe(0);
    const autre = (await post(auth, base())).body.promotion.id;
    await arreter(auth, autre);
    expect((await arreter(auth, autre)).status).toBe(409);
  });

  test('le vendeur B reçoit 404 sur PATCH, arrêt et DELETE de la promo de A', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const { id } = (await post(a.auth, base({ debut: dans(2), fin: dans(4) }))).body.promotion;
    expect((await patch(b.auth, id, { titre: 'Piraté' })).status).toBe(404);
    expect((await arreter(b.auth, id)).status).toBe(404);
    expect((await del(b.auth, id)).status).toBe(404);
    expect((await get(b.auth)).body.promotions).toEqual([]);
    expect((await prismaAdmin.promotion.findUnique({ where: { id } })).titre).toBe('Soldes');
  });

  test('sans jeton → 401', async () => {
    expect((await request(app).get(url())).status).toBe(401);
  });
});
