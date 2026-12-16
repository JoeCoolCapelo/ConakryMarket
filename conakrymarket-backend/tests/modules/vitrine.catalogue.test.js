const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit, creerCategorie } = require('../helpers/factories');

const MIN = 60 * 1000;
const t0 = Date.now() - 100 * MIN;
const date = (n) => new Date(t0 + n * MIN);

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

const get = (chemin) => request(app).get(`/api/vitrine/${chemin}`);

let numero = 0;
async function creerAvis(boutiqueId, produitId, overrides = {}) {
  numero += 1;
  const cmd = await prismaAdmin.commande.create({
    data: {
      boutique_id: boutiqueId, numero, jeton_suivi: `jeton-${Date.now()}-${numero}`,
      client_nom: 'Client', client_telephone: '+224620000000', montant_total: 1000n,
      mode_paiement: 'especes_livraison',
    },
  });
  return prismaAdmin.avis.create({
    data: {
      boutique_id: boutiqueId, produit_id: produitId, commande_id: cmd.id,
      nom_client: 'Aïssatou', note: 5, commentaire: 'Super', ...overrides,
    },
  });
}

describe('catégories', () => {
  test('tri par ordre, nb_produits ignore les produits inactifs', async () => {
    const b = await creerBoutique();
    const c2 = await creerCategorie(b.id, { nom: 'Mode', ordre: 2 });
    const c1 = await creerCategorie(b.id, { nom: 'Téléphones', ordre: 1 });
    await creerProduit(b.id, { categorie_id: c1.id });
    await creerProduit(b.id, { categorie_id: c1.id, actif: false });
    const res = await get(`${b.slug}/categories`);
    expect(res.status).toBe(200);
    expect(res.body.categories.map((c) => c.slug)).toEqual([c1.slug, c2.slug]);
    expect(res.body.categories[0].nb_produits).toBe(1);
    expect(res.body.categories[1].nb_produits).toBe(0);
    expect(Object.keys(res.body.categories[0]).sort()).toEqual(['id', 'image_url', 'nb_produits', 'nom', 'slug']);
  });
});

describe('liste des produits', () => {
  let b;
  beforeEach(async () => {
    b = await creerBoutique();
  });

  test('3 actifs + 1 inactif : total 3, montants numériques, carte complète', async () => {
    await creerProduit(b.id, { images: ['a.jpg', 'b.jpg'], prix_barre: 12000n });
    await creerProduit(b.id, { stock: 0 });
    await creerProduit(b.id);
    await creerProduit(b.id, { actif: false });
    const res = await get(`${b.slug}/produits`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.page).toBe(1);
    expect(res.body.par_page).toBe(24);
    expect(typeof res.body.produits[0].prix).toBe('number');
    const avecImage = res.body.produits.find((p) => p.image === 'a.jpg');
    expect(avecImage.prix_barre).toBe(12000);
    expect(res.body.produits.find((p) => p.en_stock === false)).toBeDefined();
    expect(res.body.produits.find((p) => p.image === null)).toBeDefined();
    expect(Object.keys(avecImage).sort()).toEqual(
      ['en_stock', 'id', 'image', 'nom', 'note_moyenne', 'prix', 'prix_barre', 'prix_effectif', 'reduction', 'slug']
    );
  });

  test('filtre par catégorie, catégorie inconnue = liste vide', async () => {
    const c = await creerCategorie(b.id);
    await creerProduit(b.id, { categorie_id: c.id });
    await creerProduit(b.id);
    const res = await get(`${b.slug}/produits?categorie=${c.slug}`);
    expect(res.body.total).toBe(1);
    const vide = await get(`${b.slug}/produits?categorie=inconnue`);
    expect(vide.status).toBe(200);
    expect(vide.body).toMatchObject({ produits: [], total: 0 });
  });

  test('recherche insensible à la casse', async () => {
    await creerProduit(b.id, { nom: 'Samsung A15' });
    await creerProduit(b.id, { nom: 'Robe' });
    const res = await get(`${b.slug}/produits?q=SAMS`);
    expect(res.body.produits.map((p) => p.nom)).toEqual(['Samsung A15']);
  });

  test('bornes de prix inclusives et filtre mis_en_avant', async () => {
    await creerProduit(b.id, { prix: 4999n });
    await creerProduit(b.id, { prix: 5000n, mis_en_avant: true });
    await creerProduit(b.id, { prix: 20000n });
    await creerProduit(b.id, { prix: 20001n });
    const res = await get(`${b.slug}/produits?prix_min=5000&prix_max=20000`);
    expect(res.body.produits.map((p) => p.prix).sort((x, y) => x - y)).toEqual([5000, 20000]);
    const mea = await get(`${b.slug}/produits?mis_en_avant=true`);
    expect(mea.body.total).toBe(1);
  });

  test('tri prix_asc / prix_desc / recent', async () => {
    await creerProduit(b.id, { prix: 300n, cree_le: date(1) });
    await creerProduit(b.id, { prix: 100n, cree_le: date(2) });
    await creerProduit(b.id, { prix: 200n, cree_le: date(3) });
    const prix = async (tri) => (await get(`${b.slug}/produits?tri=${tri}`)).body.produits.map((p) => p.prix);
    expect(await prix('prix_asc')).toEqual([100, 200, 300]);
    expect(await prix('prix_desc')).toEqual([300, 200, 100]);
    expect(await prix('recent')).toEqual([200, 100, 300]);
  });

  test('pagination', async () => {
    for (let i = 1; i <= 3; i += 1) await creerProduit(b.id, { prix: BigInt(i * 100), cree_le: date(i) });
    const res = await get(`${b.slug}/produits?tri=prix_asc&page=2&par_page=2`);
    expect(res.body.produits.map((p) => p.prix)).toEqual([300]);
    expect(res.body).toMatchObject({ total: 3, page: 2, par_page: 2 });
  });

  test('requête invalide : par_page trop grand, paramètre inconnu, tri inconnu', async () => {
    for (const qs of ['par_page=49', 'foo=1', 'tri=hasard', 'page=0', 'prix_min=-1', 'q=', 'mis_en_avant=oui',
      'prix_min=99999999999999999999', 'prix_max=99999999999999999999', 'page=99999999999999999999']) {
      const res = await get(`${b.slug}/produits?${qs}`);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    }
  });
});

describe('limite de formule (max_produits)', () => {
  test('seuls les plus anciens produits restent visibles', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: 'Gratuite-test', prix_mensuel: 0n, prix_annuel: 0n, max_produits: 2 },
    });
    const b = await creerBoutique({ formule_id: f.id });
    const p1 = await creerProduit(b.id, { cree_le: date(1) });
    const p2 = await creerProduit(b.id, { cree_le: date(2) });
    const p3 = await creerProduit(b.id, { cree_le: date(3) });
    const c = await creerCategorie(b.id);
    await prismaAdmin.produit.update({ where: { id: p3.id }, data: { categorie_id: c.id } });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.total).toBe(2);
    expect(res.body.produits.map((p) => p.id).sort()).toEqual([p1.id, p2.id].sort());
    const fiche = await get(`${b.slug}/produits/${p3.slug}`);
    expect(fiche.status).toBe(404);
    expect(fiche.body.code).toBe('PRODUIT_INTROUVABLE');
    expect((await get(`${b.slug}/produits/${p3.slug}/avis`)).status).toBe(404);
    expect((await get(`${b.slug}/produits/${p1.slug}`)).status).toBe(200);
    const cats = await get(`${b.slug}/categories`);
    expect(cats.body.categories[0].nb_produits).toBe(0);
  });
});

describe('quota de formule : cas limites', () => {
  test('un produit inactif ancien ne consomme pas le quota', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: 'Quota-test', prix_mensuel: 0n, prix_annuel: 0n, max_produits: 2 },
    });
    const b = await creerBoutique({ formule_id: f.id });
    await creerProduit(b.id, { cree_le: date(1), actif: false });
    const p2 = await creerProduit(b.id, { cree_le: date(2) });
    const p3 = await creerProduit(b.id, { cree_le: date(3) });
    const p4 = await creerProduit(b.id, { cree_le: date(4) });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.produits.map((p) => p.id).sort()).toEqual([p2.id, p3.id].sort());
    expect((await get(`${b.slug}/produits/${p4.slug}`)).status).toBe(404);
  });

  test('max_produits null : tous les produits actifs sont visibles', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: 'Illimitee-test', prix_mensuel: 0n, prix_annuel: 0n, max_produits: null },
    });
    const b = await creerBoutique({ formule_id: f.id });
    for (let i = 1; i <= 5; i += 1) await creerProduit(b.id, { cree_le: date(i) });
    await creerProduit(b.id, { actif: false });
    expect((await get(`${b.slug}/produits`)).body.total).toBe(5);
  });
});

describe('fiche produit et avis', () => {
  test('fiche complète, nb_avis hors avis masqués', async () => {
    const b = await creerBoutique();
    const c = await creerCategorie(b.id, { nom: 'Mode' });
    const p = await creerProduit(b.id, {
      categorie_id: c.id, images: ['x.jpg', 'y.jpg'], description: 'Belle robe',
      caracteristiques: { couleur: 'rouge' }, stock: 0,
    });
    await creerAvis(b.id, p.id);
    await creerAvis(b.id, p.id, { masque: true });
    const res = await get(`${b.slug}/produits/${p.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.produit).toMatchObject({
      id: p.id, slug: p.slug, prix: 10000, prix_barre: null, images: ['x.jpg', 'y.jpg'],
      description: 'Belle robe', caracteristiques: { couleur: 'rouge' }, stock: 0, en_stock: false,
      nb_avis: 1, categorie: { nom: 'Mode', slug: c.slug },
    });
  });

  test('produit sans catégorie, inactif ou inconnu', async () => {
    const b = await creerBoutique();
    const p = await creerProduit(b.id);
    const inactif = await creerProduit(b.id, { actif: false });
    expect((await get(`${b.slug}/produits/${p.slug}`)).body.produit.categorie).toBeNull();
    for (const slug of [inactif.slug, 'nexiste-pas']) {
      const res = await get(`${b.slug}/produits/${slug}`);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('PRODUIT_INTROUVABLE');
    }
  });

  test('avis : masqués exclus, plus récent en premier, pagination', async () => {
    const b = await creerBoutique();
    const p = await creerProduit(b.id);
    await creerAvis(b.id, p.id, { commentaire: 'ancien', cree_le: date(1) });
    await creerAvis(b.id, p.id, { commentaire: 'récent', cree_le: date(2) });
    await creerAvis(b.id, p.id, { commentaire: 'caché', masque: true, cree_le: date(3) });
    const res = await get(`${b.slug}/produits/${p.slug}/avis`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.avis.map((a) => a.commentaire)).toEqual(['récent', 'ancien']);
    expect(res.body.avis[0].nom_client).toBe('Aïssatou');
    expect(Object.keys(res.body.avis[0]).sort()).toEqual(['commentaire', 'cree_le', 'nom_client', 'note']);
    expect(res.body).toMatchObject({ page: 1, par_page: 10 });
    const p2 = await get(`${b.slug}/produits/${p.slug}/avis?page=2&par_page=1`);
    expect(p2.body.avis.map((a) => a.commentaire)).toEqual(['ancien']);
    expect((await get(`${b.slug}/produits/${p.slug}/avis?par_page=51`)).status).toBe(400);
    expect((await get(`${b.slug}/produits/${p.slug}/avis?foo=1`)).body.code).toBe('VALIDATION');
    const enorme = await get(`${b.slug}/produits/${p.slug}/avis?page=99999999999999999999`);
    expect(enorme.status).toBe(400);
    expect(enorme.body.code).toBe('VALIDATION');
  });
});

describe('isolation entre boutiques (spec §7.9)', () => {
  test('aucune donnée de B via le slug de A', async () => {
    const a = await creerBoutique();
    const b = await creerBoutique();
    const pa = await creerProduit(a.id, { slug: 'commun', nom: 'Produit A' });
    const pb = await creerProduit(b.id, { slug: 'commun', nom: 'Produit B' });
    const seulB = await creerProduit(b.id, { slug: 'seulement-b' });
    const cb = await creerCategorie(b.id, { slug: 'cat-b' });
    await creerAvis(b.id, pb.id);
    const res = await get(`${a.slug}/produits/${seulB.slug}`);
    expect(res.status).toBe(404);
    expect((await get(`${a.slug}/produits/${seulB.slug}/avis`)).status).toBe(404);
    const fiche = await get(`${a.slug}/produits/commun`);
    expect(fiche.body.produit.id).toBe(pa.id);
    expect(fiche.body.produit.nb_avis).toBe(0);
    expect((await get(`${a.slug}/produits/commun/avis`)).body.total).toBe(0);
    const liste = await get(`${a.slug}/produits`);
    expect(liste.body.produits.map((p) => p.id)).toEqual([pa.id]);
    expect((await get(`${a.slug}/categories`)).body.categories).toEqual([]);
    expect((await get(`${a.slug}/produits?categorie=${cb.slug}`)).body.total).toBe(0);
  });
});

describe('boutique suspendue', () => {
  test('403 BOUTIQUE_INDISPONIBLE sur les quatre routes', async () => {
    const b = await creerBoutique({ statut: 'suspendue', date_fin_essai: new Date(Date.now() - 100 * 24 * 60 * MIN) });
    const p = await creerProduit(b.id);
    const chemins = [
      `${b.slug}/categories`, `${b.slug}/produits`,
      `${b.slug}/produits/${p.slug}`, `${b.slug}/produits/${p.slug}/avis`,
    ];
    for (const c of chemins) {
      const res = await get(c);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('BOUTIQUE_INDISPONIBLE');
    }
  });
});

describe('avis : nom affiché', () => {
  test('nom_client public abrégé (Prénom X.), valeur stockée inchangée', async () => {
    const b = await creerBoutique();
    const p = await creerProduit(b.id);
    await creerAvis(b.id, p.id, { nom_client: 'Mamadou Saliou Bah' });
    const res = await get(`${b.slug}/produits/${p.slug}/avis`);
    expect(res.body.avis[0].nom_client).toBe('Mamadou B.');
    expect((await prismaAdmin.avis.findFirst()).nom_client).toBe('Mamadou Saliou Bah');
  });
});

describe('promotions en vitrine', () => {
  const JOUR = 24 * 60 * MIN;
  const promo = (boutiqueId, o = {}) => prismaAdmin.promotion.create({
    data: {
      boutique_id: boutiqueId, titre: 'Soldes', pourcentage: 20, portee: 'boutique',
      debut: new Date(Date.now() - JOUR), fin: new Date(Date.now() + JOUR), ...o,
    },
  });
  let b;
  beforeEach(async () => {
    b = await creerBoutique();
  });

  test('promo boutique : prix_effectif et reduction sur carte et fiche', async () => {
    const p = await creerProduit(b.id, { prix: 150000n });
    await creerProduit(b.id, { prix: 60n });
    await promo(b.id);
    const res = await get(`${b.slug}/produits`);
    const carte = res.body.produits.find((x) => x.id === p.id);
    expect(carte).toMatchObject({ prix: 150000, prix_effectif: 120000, reduction: 20 });
    const bon = res.body.produits.find((x) => x.prix === 60);
    expect(bon).toMatchObject({ prix_effectif: 60, reduction: null });
    const fiche = await get(`${b.slug}/produits/${p.slug}`);
    expect(fiche.body.produit).toMatchObject({ prix: 150000, prix_effectif: 120000, reduction: 20 });
    expect(fiche.body.produit).not.toHaveProperty('categorie_id');
  });

  test('promo programmée : aucune réduction', async () => {
    const p = await creerProduit(b.id, { prix: 150000n });
    await promo(b.id, { debut: new Date(Date.now() + JOUR), fin: new Date(Date.now() + 2 * JOUR) });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.produits.find((x) => x.id === p.id)).toMatchObject({ prix_effectif: 150000, reduction: null });
  });

  test('promo catégorie : seuls les produits de la catégorie sont réduits', async () => {
    const c = await creerCategorie(b.id);
    const dedans = await creerProduit(b.id, { prix: 50000n, categorie_id: c.id });
    const dehors = await creerProduit(b.id, { prix: 50000n });
    await promo(b.id, { portee: 'categorie', categorie_id: c.id });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.produits.find((x) => x.id === dedans.id).reduction).toBe(20);
    expect(res.body.produits.find((x) => x.id === dehors.id).reduction).toBeNull();
  });

  test('catégorie supprimée : plus de réduction', async () => {
    const c = await creerCategorie(b.id);
    const p = await creerProduit(b.id, { prix: 50000n });
    await promo(b.id, { portee: 'categorie', categorie_id: c.id });
    await prismaAdmin.categorie.delete({ where: { id: c.id } });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.produits.find((x) => x.id === p.id)).toMatchObject({ prix_effectif: 50000, reduction: null });
  });

  test('promo produits dont le seul produit est supprimé : plus de réduction', async () => {
    const p1 = await creerProduit(b.id, { prix: 50000n });
    const p2 = await creerProduit(b.id, { prix: 50000n });
    const pr = await promo(b.id, { portee: 'produits' });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: pr.id, produit_id: p1.id, boutique_id: b.id } });
    await prismaAdmin.produit.delete({ where: { id: p1.id } });
    const res = await get(`${b.slug}/produits`);
    expect(res.body.produits.find((x) => x.id === p2.id).reduction).toBeNull();
  });

  test('?promo=true : seulement les produits réduits, total cohérent', async () => {
    const c = await creerCategorie(b.id);
    const r1 = await creerProduit(b.id, { prix: 50000n, categorie_id: c.id });
    await creerProduit(b.id, { prix: 50000n });
    await creerProduit(b.id, { prix: 60n, categorie_id: c.id });
    await promo(b.id, { portee: 'categorie', categorie_id: c.id });
    const res = await get(`${b.slug}/produits?promo=true`);
    expect(res.status).toBe(200);
    expect(res.body.produits.map((x) => x.id)).toEqual([r1.id]);
    expect(res.body.total).toBe(1);
  });

  test('?promo=true sans promo active : liste vide', async () => {
    await creerProduit(b.id, { prix: 50000n });
    const res = await get(`${b.slug}/produits?promo=true`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ produits: [], total: 0 });
  });
});
