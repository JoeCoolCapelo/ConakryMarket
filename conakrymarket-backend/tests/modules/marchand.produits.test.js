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

async function marchandAvecBoutique(overrides = {}) {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id, ...overrides });
  return { user, boutique, auth: jetonMarchand(user) };
}

const url = (id = '', qs = '') => `/api/marchand/produits${id ? `/${id}` : ''}${qs}`;
const get = (auth, id, qs) => request(app).get(url(id, qs)).set('Authorization', auth);
const post = (auth, body) => request(app).post(url()).set('Authorization', auth).send(body);
const patch = (auth, id, body) => request(app).patch(url(id)).set('Authorization', auth).send(body);
const del = (auth, id) => request(app).delete(url(id)).set('Authorization', auth);
const urlImage = (id) => `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${id}/x.jpg`;
const valide = (extra = {}) => ({ nom: 'Pagne wax', prix: 15000, stock: 5, ...extra });
const creerCommande = (boutiqueId) => prismaAdmin.commande.create({
  data: {
    boutique_id: boutiqueId, numero: 1, jeton_suivi: `jeton-${Math.random().toString(36).slice(2)}`,
    client_nom: 'Client', client_telephone: '+224620000001', montant_total: 7000n, mode_paiement: 'orange_money',
  },
});
const INCONNU = '00000000-0000-4000-8000-000000000000';

describe('création', () => {
  test('POST valide → 201, prix en nombre, slug généré, défauts appliqués', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await post(auth, valide({ description: 'Beau pagne', prix_barre: 20000 }));
    expect(res.status).toBe(201);
    expect(res.body.produit).toMatchObject({
      nom: 'Pagne wax', slug: 'pagne-wax', prix: 15000, prix_barre: 20000, stock: 5,
      description: 'Beau pagne', actif: true, mis_en_avant: false, images: [], caracteristiques: [],
      categorie_id: null, visible_en_vitrine: true,
    });
    expect(typeof res.body.produit.prix).toBe('number');
    expect((await prismaAdmin.produit.findUnique({ where: { id: res.body.produit.id } })).boutique_id).toBe(boutique.id);
    const second = await post(auth, valide());
    expect(second.body.produit.slug).toBe('pagne-wax-2');
  });

  test('validation : prix_barre <= prix, prix décimal, champs inconnus, bornes → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    const egal = await post(auth, valide({ prix_barre: 15000 }));
    expect(egal.status).toBe(400);
    expect(egal.body.code).toBe('VALIDATION');
    expect(JSON.stringify(egal.body.erreurs)).toContain('Le prix barré doit être supérieur au prix.');
    const mauvais = [
      valide({ prix: 1.5 }), valide({ prix: -1 }), valide({ stock: 1000001 }), valide({ nom: 'A' }),
      valide({ boutique_id: INCONNU }), valide({ images: new Array(9).fill('x') }),
      valide({ caracteristiques: [{ nom: '', valeur: 'v' }] }), valide({ categorie_id: 'pas-uuid' }),
      valide({ caracteristiques: new Array(31).fill({ nom: 'a', valeur: 'b' }) }),
    ];
    for (const body of mauvais) {
      const res = await post(auth, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    }
  });

  test('catégorie de B ou inconnue → 400 CATEGORIE_INTROUVABLE, rien créé', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cb = await creerCategorie(b.boutique.id);
    for (const id of [cb.id, INCONNU]) {
      const res = await post(a.auth, valide({ categorie_id: id }));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('CATEGORIE_INTROUVABLE');
    }
    expect(await prismaAdmin.produit.count({ where: { boutique_id: a.boutique.id } })).toBe(0);
    const ca = await creerCategorie(a.boutique.id);
    const ok = await post(a.auth, valide({ categorie_id: ca.id }));
    expect(ok.status).toBe(201);
    expect(ok.body.produit.categorie_id).toBe(ca.id);
  });

  test('image du dossier de B → 400 IMAGE_INVALIDE ; image de la boutique acceptée', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const mauvaise = await post(a.auth, valide({ images: [urlImage(a.boutique.id), urlImage(b.boutique.id)] }));
    expect(mauvaise.status).toBe(400);
    expect(mauvaise.body.code).toBe('IMAGE_INVALIDE');
    expect(await prismaAdmin.produit.count({ where: { boutique_id: a.boutique.id } })).toBe(0);
    const bonne = await post(a.auth, valide({ images: [urlImage(a.boutique.id)] }));
    expect(bonne.status).toBe(201);
    expect(bonne.body.produit.images).toEqual([urlImage(a.boutique.id)]);
  });
});

describe('limite de formule', () => {
  test('Starter à 29 produits : deux POST simultanés → [201, 403], 30 produits au final', async () => {
    const starter = await prismaAdmin.formule.findUnique({ where: { nom: 'Starter' } });
    expect(starter.max_produits).toBe(30);
    const { boutique, auth } = await marchandAvecBoutique({ formule_id: starter.id });
    for (let i = 0; i < 29; i++) await creerProduit(boutique.id);
    const res = await Promise.all([post(auth, valide({ nom: 'Un' })), post(auth, valide({ nom: 'Deux' }))]);
    expect(res.map((r) => r.status).sort()).toEqual([201, 403]);
    const refus = res.find((r) => r.status === 403);
    expect(refus.body.code).toBe('LIMITE_FORMULE');
    expect(refus.body.message).toBe('Votre formule permet 30 produits. Passez à une formule supérieure pour en ajouter.');
    expect(refus.body.details).toEqual({ max_produits: 30 });
    expect(await prismaAdmin.produit.count({ where: { boutique_id: boutique.id } })).toBe(30);
  });

  test('rétrogradation : formule à 2 produits, 3 existants → le plus récent non visible en vitrine', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: `Mini-${Date.now()}`, prix_mensuel: 1n, prix_annuel: 1n, max_produits: 2 },
    });
    const { boutique, auth } = await marchandAvecBoutique({ formule_id: f.id });
    const base = Date.now();
    const p1 = await creerProduit(boutique.id, { cree_le: new Date(base - 3000) });
    const p2 = await creerProduit(boutique.id, { cree_le: new Date(base - 2000) });
    const p3 = await creerProduit(boutique.id, { cree_le: new Date(base - 1000) });
    const res = await get(auth);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.produits.map((p) => p.id)).toEqual([p3.id, p2.id, p1.id]);
    expect(res.body.produits.map((p) => p.visible_en_vitrine)).toEqual([false, true, true]);
    const refus = await post(auth, valide());
    expect(refus.status).toBe(403);
    expect(refus.body.details).toEqual({ max_produits: 2 });
  });

  test('formule illimitée ou absente : pas de limite', async () => {
    const { auth } = await marchandAvecBoutique();
    expect((await post(auth, valide())).status).toBe(201);
  });
});

describe('lecture', () => {
  test('liste filtrée (q, categorie_id, actif), paginée, triée par cree_le desc, sans B', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cat = await creerCategorie(a.boutique.id);
    const base = Date.now();
    const p1 = await creerProduit(a.boutique.id, { nom: 'Robe rouge', categorie_id: cat.id, cree_le: new Date(base - 3000) });
    const p2 = await creerProduit(a.boutique.id, { nom: 'Robe bleue', actif: false, cree_le: new Date(base - 2000) });
    const p3 = await creerProduit(a.boutique.id, { nom: 'Sac', cree_le: new Date(base - 1000) });
    await creerProduit(b.boutique.id, { nom: 'Robe de B' });
    const tout = await get(a.auth);
    expect(tout.body).toMatchObject({ total: 3, page: 1, par_page: 20 });
    expect(tout.body.produits.map((p) => p.id)).toEqual([p3.id, p2.id, p1.id]);
    expect(tout.body.produits[1].visible_en_vitrine).toBe(false);
    expect((await get(a.auth, '', '?q=robe')).body.total).toBe(2);
    expect((await get(a.auth, '', `?categorie_id=${cat.id}`)).body.produits.map((p) => p.id)).toEqual([p1.id]);
    expect((await get(a.auth, '', '?actif=false')).body.produits.map((p) => p.id)).toEqual([p2.id]);
    expect((await get(a.auth, '', '?actif=true')).body.total).toBe(2);
    const page = await get(a.auth, '', '?page=2&par_page=2');
    expect(page.body.produits.map((p) => p.id)).toEqual([p1.id]);
    expect(page.body.total).toBe(3);
    expect((await get(a.auth, '', '?actif=peutetre')).status).toBe(400);
  });

  test('GET /:id renvoie le produit complet', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 5000n });
    const res = await get(auth, p.id);
    expect(res.status).toBe(200);
    expect(res.body.produit).toMatchObject({ id: p.id, prix: 5000, visible_en_vitrine: true });
  });
});

describe('modification', () => {
  test('PATCH partiel ; le slug ne change pas au renommage', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { slug: 'ancien', prix: 1000n });
    const res = await patch(auth, p.id, { nom: 'Nouveau nom', stock: 0, actif: false });
    expect(res.status).toBe(200);
    expect(res.body.produit).toMatchObject({ slug: 'ancien', nom: 'Nouveau nom', stock: 0, actif: false, prix: 1000 });
    expect(res.body.produit.visible_en_vitrine).toBe(false);
  });

  test('prix_barre vérifié contre la valeur fusionnée', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 10000n, prix_barre: 15000n });
    const baisse = await patch(auth, p.id, { prix: 20000 });
    expect(baisse.status).toBe(400);
    expect(baisse.body.code).toBe('VALIDATION');
    const ok = await patch(auth, p.id, { prix: 12000 });
    expect(ok.status).toBe(200);
    const efface = await patch(auth, p.id, { prix: 50000, prix_barre: null });
    expect(efface.status).toBe(200);
    expect(efface.body.produit.prix_barre).toBeNull();
    const barre = await patch(auth, p.id, { prix_barre: 40000 });
    expect(barre.status).toBe(400);
    expect(barre.body.erreurs).toEqual([{ champ: 'body.prix_barre', message: 'Le prix barré doit être supérieur au prix.' }]);
  });

  test('DELETE attend une commande concurrente en cours sur le produit, puis détache la ligne (pas de 500)', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n });
    const commande = await creerCommande(boutique.id);
    let liberer;
    const bloque = new Promise((r) => { liberer = r; });
    const concurrente = prismaAdmin.$transaction(async (tx) => {
      await tx.commandeArticle.create({
        data: { boutique_id: boutique.id, commande_id: commande.id, produit_id: p.id, nom: 'x', prix_unitaire: 1000n, quantite: 1, sous_total: 1000n },
      });
      await bloque; // la ligne (non validée) verrouille le produit en lecture de clé
    });
    await new Promise((r) => setTimeout(r, 300));
    const suppression = del(auth, p.id).then((r) => r);
    await new Promise((r) => setTimeout(r, 500));
    liberer();
    await concurrente;
    const res = await suppression;
    expect(res.status).toBeLessThan(300);
    const lignes = await prismaAdmin.commandeArticle.findMany({ where: { commande_id: commande.id } });
    expect(lignes).toHaveLength(1);
    expect(lignes[0].produit_id).toBeNull();
  }, 20000);

  test('catégorie étrangère / image invalide → 400, rien modifié', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cb = await creerCategorie(b.boutique.id);
    const p = await creerProduit(a.boutique.id, { nom: 'Intact' });
    const cat = await patch(a.auth, p.id, { nom: 'Changé', categorie_id: cb.id });
    expect(cat.status).toBe(400);
    expect(cat.body.code).toBe('CATEGORIE_INTROUVABLE');
    const img = await patch(a.auth, p.id, { nom: 'Changé', images: [urlImage(b.boutique.id)] });
    expect(img.status).toBe(400);
    expect(img.body.code).toBe('IMAGE_INVALIDE');
    expect((await prismaAdmin.produit.findUnique({ where: { id: p.id } })).nom).toBe('Intact');
  });
});

describe('suppression', () => {
  test('DELETE d\'un produit commandé → 204, la ligne garde nom et prix avec produit_id null', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { nom: 'Vendu', prix: 7000n });
    const commande = await creerCommande(boutique.id);
    const ligne = await prismaAdmin.commandeArticle.create({
      data: {
        boutique_id: boutique.id, commande_id: commande.id, produit_id: p.id,
        nom: 'Vendu', prix_unitaire: 7000n, quantite: 1, sous_total: 7000n,
      },
    });
    const res = await del(auth, p.id);
    expect(res.status).toBe(204);
    expect(await prismaAdmin.produit.findUnique({ where: { id: p.id } })).toBeNull();
    const apres = await prismaAdmin.commandeArticle.findUnique({ where: { id: ligne.id } });
    expect(apres).toMatchObject({ produit_id: null, nom: 'Vendu', prix_unitaire: 7000n });
  });

  test('DELETE supprime aussi les avis du produit', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const commande = await creerCommande(boutique.id);
    await prismaAdmin.avis.create({
      data: { boutique_id: boutique.id, produit_id: p.id, commande_id: commande.id, nom_client: 'Aïssatou', note: 5 },
    });
    expect((await del(auth, p.id)).status).toBe(204);
    expect(await prismaAdmin.avis.count({ where: { boutique_id: boutique.id } })).toBe(0);
  });
});

describe('isolation', () => {
  test('GET, PATCH et DELETE sur un produit de B ou inconnu → 404 PRODUIT_INTROUVABLE, intact', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const pb = await creerProduit(b.boutique.id, { nom: 'Chez B' });
    for (const id of [pb.id, INCONNU]) {
      for (const res of [await get(a.auth, id), await patch(a.auth, id, { nom: 'Piraté' }), await del(a.auth, id)]) {
        expect(res.status).toBe(404);
        expect(res.body.code).toBe('PRODUIT_INTROUVABLE');
      }
    }
    expect((await prismaAdmin.produit.findUnique({ where: { id: pb.id } })).nom).toBe('Chez B');
    expect((await get(a.auth, 'pas-uuid')).status).toBe(400);
  });
});
