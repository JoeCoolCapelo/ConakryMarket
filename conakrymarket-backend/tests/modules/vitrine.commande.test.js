const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit, creerMoyenPaiement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

// Total que le client verrait (prix en base, sans promo) : les tests sans promo envoient le bon total_attendu.
async function totalAffiche(articles) {
  let total = 0n;
  for (const a of Array.isArray(articles) ? articles : []) {
    try {
      const p = await prismaAdmin.produit.findUnique({ where: { id: a.produit_id } });
      if (p && Number.isInteger(a.quantite)) total += p.prix * BigInt(a.quantite);
    } catch { /* identifiant invalide : le test vise la validation */ }
  }
  return Number(total);
}
const commanderSans = (slug, corps) => request(app).post(`/api/vitrine/${slug}/commandes`).send(corps);
const commander = async (slug, corps) => commanderSans(slug, { total_attendu: await totalAffiche(corps.articles), ...corps });

const client = (overrides = {}) => ({ nom: 'Mariama Diallo', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu', ...overrides });

const corps = (articles, overrides = {}) => ({
  client: client(),
  mode_paiement: 'orange_money',
  articles,
  ...overrides,
});

const stock = async (id) => (await prismaAdmin.produit.findUnique({ where: { id } })).stock;

describe('commande nominale', () => {
  test('201, référence CMD-0001, prix recalculés, stocks décrémentés, historique, instructions', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p1 = await creerProduit(b.id, { prix: 15000n, stock: 5 });
    const p2 = await creerProduit(b.id, { prix: 2500n, stock: 3 });
    const res = await commander(b.slug, corps([
      { produit_id: p1.id, quantite: 2 },
      { produit_id: p2.id, quantite: 1 },
    ], { client: client({ email: 'mariama@example.com', ville: 'Conakry', quartier: 'Kaloum', details: 'Près du marché' }) }));
    expect(res.status).toBe(201);
    const { commande, instructions_paiement, lien_suivi } = res.body;
    expect(commande.numero).toBe(1);
    expect(commande.reference).toBe('CMD-0001');
    expect(commande.statut).toBe('nouvelle');
    expect(commande.mode_paiement).toBe('orange_money');
    expect(commande.montant_total).toBe(32500);
    expect(typeof commande.montant_total).toBe('number');
    expect(commande.cree_le).toBeDefined();
    expect(commande.jeton_suivi).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(lien_suivi).toBe(`/b/${b.slug}/suivi/${commande.jeton_suivi}`);
    expect(instructions_paiement).toEqual({
      type: 'orange_money', numero: '+224620112233', montant_total: 32500, reference: 'CMD-0001',
    });
    expect(await stock(p1.id)).toBe(3);
    expect(await stock(p2.id)).toBe(2);

    const enBase = await prismaAdmin.commande.findUnique({
      where: { jeton_suivi: commande.jeton_suivi },
      include: { articles: true, historique: true },
    });
    expect(enBase.client_telephone).toBe('+224621234567');
    expect(enBase.client_ville).toBe('Conakry');
    expect(enBase.client_quartier).toBe('Kaloum');
    expect(enBase.client_details).toBe('Près du marché');
    expect(enBase.client_email).toBe('mariama@example.com');
    expect(enBase.client_id).not.toBeNull();
    expect(enBase.articles).toHaveLength(2);
    const a1 = enBase.articles.find((a) => a.produit_id === p1.id);
    expect(a1).toMatchObject({ nom: p1.nom, prix_unitaire: 15000n, quantite: 2, sous_total: 30000n });
    expect(enBase.historique).toHaveLength(1);
    expect(enBase.historique[0]).toMatchObject({ statut: 'nouvelle', par: 'client' });

    const fiche = await prismaAdmin.clientBoutique.findUnique({ where: { id: enBase.client_id } });
    expect(fiche).toMatchObject({
      nom: 'Mariama Diallo', telephone: '+224621234567', email: 'mariama@example.com',
      adresse: 'Kaloum, Conakry', nb_commandes: 1, total_achats: 32500n,
    });
  });

  test('un prix envoyé dans le corps est refusé (champ inconnu)', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id);
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1, prix: 1 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(await stock(p.id)).toBe(10);
  });

  test('deuxième commande → CMD-0002 ; une autre boutique ne change pas le compteur', async () => {
    const b = await creerBoutique();
    const autre = await creerBoutique();
    await creerMoyenPaiement(b.id);
    await creerMoyenPaiement(autre.id);
    const p = await creerProduit(b.id);
    const q = await creerProduit(autre.id);
    expect((await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]))).body.commande.reference).toBe('CMD-0001');
    const r2 = await commander(autre.slug, corps([{ produit_id: q.id, quantite: 1 }]));
    expect(r2.body.commande.reference).toBe('CMD-0001');
    const r3 = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(r3.status).toBe(201);
    expect(r3.body.commande.reference).toBe('CMD-0002');
  });
});

describe('stock', () => {
  test('lignes en double fusionnées : stock 3 → 409', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 3 });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 2 }, { produit_id: p.id, quantite: 2 }]));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('STOCK_INSUFFISANT');
    expect(res.body.message).toBe('Stock insuffisant pour un ou plusieurs produits.');
    expect(res.body.details).toEqual([{ produit_id: p.id, nom: p.nom, stock_disponible: 3 }]);
    expect(await stock(p.id)).toBe(3);
  });

  test('lignes en double fusionnées : stock 4 → 201, une seule ligne de quantité 4', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 4 });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 2 }, { produit_id: p.id, quantite: 2 }]));
    expect(res.status).toBe(201);
    const articles = await prismaAdmin.commandeArticle.findMany({ where: { boutique_id: b.id } });
    expect(articles).toHaveLength(1);
    expect(articles[0].quantite).toBe(4);
    expect(await stock(p.id)).toBe(0);
  });

  test('dernière unité : deux commandes concurrentes → [201, 409]', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 1 });
    const c = corps([{ produit_id: p.id, quantite: 1 }]);
    const resultats = await Promise.all([commander(b.slug, c), commander(b.slug, c)]);
    expect(resultats.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stock(p.id)).toBe(0);
    expect(await prismaAdmin.commande.count({ where: { boutique_id: b.id } })).toBe(1);
  });

  test('rollback : un produit en rupture annule toute la commande', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    // Rôles choisis après création : A (en stock) est toujours verrouillé/décrémenté en premier.
    const [a, z] = [await creerProduit(b.id, { stock: 5 }), await creerProduit(b.id, { stock: 5 })]
      .sort((x, y) => (x.id < y.id ? -1 : 1));
    await prismaAdmin.produit.update({ where: { id: z.id }, data: { stock: 0 } });
    const res = await commander(b.slug, corps([{ produit_id: a.id, quantite: 1 }, { produit_id: z.id, quantite: 1 }]));
    expect(res.status).toBe(409);
    expect(res.body.details[0].produit_id).toBe(z.id);
    expect(res.body.details[0].stock_disponible).toBe(0);
    expect(await stock(a.id)).toBe(5);
    const boutique = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
    expect(boutique.prochain_numero_commande).toBe(1);
    expect(await prismaAdmin.commande.count()).toBe(0);
    expect(await prismaAdmin.clientBoutique.count()).toBe(0);
  });

  test("rollback : échec après le numéro et l'upsert client annule tout", async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 5 });
    // Une commande numéro 1 existe déjà alors que le compteur vaut 1 : l'insertion de la
    // commande échoue (unique boutique_id, numero) APRÈS stock, numéro et fiche client.
    await prismaAdmin.commande.create({
      data: {
        boutique_id: b.id, numero: 1, jeton_suivi: `jeton-collision-${b.id}`, client_nom: 'Ancien',
        client_telephone: '+224620000000', montant_total: 1000n, mode_paiement: 'especes_livraison',
      },
    });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 2 }]));
    // P2002 sur commandes (boutique_id, numero) → 409 CONFLIT (errorHandler), pas STOCK_INSUFFISANT.
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONFLIT');
    expect(await stock(p.id)).toBe(5);
    const boutique = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
    expect(boutique.prochain_numero_commande).toBe(1);
    expect(await prismaAdmin.clientBoutique.count()).toBe(0);
    expect(await prismaAdmin.commande.count()).toBe(1);
    expect(await prismaAdmin.commandeArticle.count()).toBe(0);
  });
});

describe('produits indisponibles', () => {
  test('produit inactif → 400 PRODUIT_INDISPONIBLE', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { actif: false });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PRODUIT_INDISPONIBLE');
    expect(res.body.message).toBe('Un ou plusieurs produits ne sont plus disponibles.');
    expect(res.body.details).toEqual([{ produit_id: p.id }]);
    expect(await stock(p.id)).toBe(10);
  });

  test("produit d'une autre boutique → 400, stock inchangé", async () => {
    const a = await creerBoutique();
    const b = await creerBoutique();
    await creerMoyenPaiement(a.id);
    const pa = await creerProduit(a.id);
    const pb = await creerProduit(b.id, { stock: 7 });
    const res = await commander(a.slug, corps([{ produit_id: pa.id, quantite: 1 }, { produit_id: pb.id, quantite: 1 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PRODUIT_INDISPONIBLE');
    expect(res.body.details).toEqual([{ produit_id: pb.id }]);
    expect(await stock(pb.id)).toBe(7);
    expect(await stock(pa.id)).toBe(10);
  });

  test('produit masqué par max_produits → 400', async () => {
    const f = await prismaAdmin.formule.create({
      data: { nom: 'Quota-commande', prix_mensuel: 0n, prix_annuel: 0n, max_produits: 1 },
    });
    const b = await creerBoutique({ formule_id: f.id });
    await creerMoyenPaiement(b.id);
    const ancien = await creerProduit(b.id, { cree_le: new Date(Date.now() - 2 * JOUR_MS) });
    const recent = await creerProduit(b.id, { cree_le: new Date(Date.now() - JOUR_MS) });
    const res = await commander(b.slug, corps([{ produit_id: recent.id, quantite: 1 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PRODUIT_INDISPONIBLE');
    const ok = await commander(b.slug, corps([{ produit_id: ancien.id, quantite: 1 }]));
    expect(ok.status).toBe(201);
  });
});

describe('fiche client', () => {
  test('quatre formats du même numéro → une seule fiche', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { prix: 1000n, stock: 20 });
    const formats = ['+224 621 23 45 67', '00224621234567', '621234567', '621-23-45-67'];
    let quantite = 0;
    for (const telephone of formats) {
      quantite += 1;
      const res = await commander(b.slug, corps([{ produit_id: p.id, quantite }], { client: client({ telephone }) }));
      expect(res.status).toBe(201);
    }
    const fiches = await prismaAdmin.clientBoutique.findMany({ where: { boutique_id: b.id } });
    expect(fiches).toHaveLength(1);
    expect(fiches[0]).toMatchObject({ telephone: '+224621234567', nb_commandes: 4, total_achats: 10000n });
  });

  test('nouveau téléphone : deux premières commandes simultanées → une seule fiche', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p1 = await creerProduit(b.id, { prix: 1000n, stock: 10 });
    const p2 = await creerProduit(b.id, { prix: 3000n, stock: 10 });
    const resultats = await Promise.all([
      commander(b.slug, corps([{ produit_id: p1.id, quantite: 1 }], { client: client({ telephone: '628000001' }) })),
      commander(b.slug, corps([{ produit_id: p2.id, quantite: 1 }], { client: client({ telephone: '628000001' }) })),
    ]);
    expect(resultats.map((r) => r.status)).toEqual([201, 201]);
    const fiches = await prismaAdmin.clientBoutique.findMany({ where: { boutique_id: b.id } });
    expect(fiches).toHaveLength(1);
    expect(fiches[0]).toMatchObject({ telephone: '+224628000001', nb_commandes: 2, total_achats: 4000n });
  });

  test('téléphone invalide → 400 VALIDATION sur body.client.telephone', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id);
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }], { client: client({ telephone: '12345' }) }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(res.body.erreurs).toEqual([{ champ: 'body.client.telephone', message: 'Numéro de téléphone guinéen invalide.' }]);
  });
});

describe('mode de paiement', () => {
  test('mtn_momo non proposé → 400 MODE_PAIEMENT_INDISPONIBLE', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money' });
    await creerMoyenPaiement(b.id, { type: 'mtn_momo', actif: false });
    const p = await creerProduit(b.id);
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }], { mode_paiement: 'mtn_momo' }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('MODE_PAIEMENT_INDISPONIBLE');
    expect(res.body.message).toBe("Ce mode de paiement n'est pas proposé par la boutique.");
    expect(await stock(p.id)).toBe(10);
  });

  test('boutique sans moyen : especes_livraison → 201, orange_money → 400', async () => {
    const b = await creerBoutique();
    const p = await creerProduit(b.id);
    const ok = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }], { mode_paiement: 'especes_livraison' }));
    expect(ok.status).toBe(201);
    expect(ok.body.instructions_paiement.type).toBe('especes_livraison');
    expect(ok.body.instructions_paiement.numero).toBeNull();
    const ko = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }], { mode_paiement: 'orange_money' }));
    expect(ko.status).toBe(400);
    expect(ko.body.code).toBe('MODE_PAIEMENT_INDISPONIBLE');
  });
});

describe('validation du corps', () => {
  let b;
  let p;
  beforeEach(async () => {
    b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    p = await creerProduit(b.id);
  });

  test.each([
    ['articles vides', () => corps([])],
    ['quantité 0', () => corps([{ produit_id: p.id, quantite: 0 }])],
    ['51 lignes', () => corps(Array.from({ length: 51 }, () => ({ produit_id: p.id, quantite: 1 })))],
    ['email invalide', () => corps([{ produit_id: p.id, quantite: 1 }], { client: client({ email: 'pas-un-email' }) })],
    ['quartier absent', () => corps([{ produit_id: p.id, quantite: 1 }], { client: client({ quartier: undefined }) })],
    ['quartier vide', () => corps([{ produit_id: p.id, quantite: 1 }], { client: client({ quartier: '  ' }) })],
    ['lieu de livraison absent', () => corps([{ produit_id: p.id, quantite: 1 }], { client: client({ details: undefined }) })],
    ['lieu de livraison trop vague', () => corps([{ produit_id: p.id, quantite: 1 }], { client: client({ details: 'ici' }) })],
  ])('%s → 400 VALIDATION', async (_nom, fabrique) => {
    const res = await commander(b.slug, fabrique());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });
});

describe('disponibilité et limiteur', () => {
  test('essai expiré → 403 BOUTIQUE_INDISPONIBLE, aucun stock touché', async () => {
    const b = await creerBoutique({ statut: 'essai', date_fin_essai: new Date(Date.now() - JOUR_MS) });
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id);
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_INDISPONIBLE');
    expect(await stock(p.id)).toBe(10);
    expect(await prismaAdmin.commande.count()).toBe(0);
  });

  test('la 31e commande sur une boutique reçoit 429, mais une autre boutique reste ouverte (même IP)', async () => {
    const a = await creerBoutique();
    const b = await creerBoutique();
    await creerMoyenPaiement(a.id);
    await creerMoyenPaiement(b.id);
    const pa = await creerProduit(a.id, { stock: 100 });
    const pb = await creerProduit(b.id, { stock: 10 });
    for (let i = 0; i < 30; i += 1) {
      const res = await commander(a.slug, corps([{ produit_id: pa.id, quantite: 1 }]));
      expect(res.status).toBe(201);
    }
    const res = await commander(a.slug, corps([{ produit_id: pa.id, quantite: 1 }]));
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('TROP_DE_REQUETES');
    const autre = await commander(b.slug, corps([{ produit_id: pb.id, quantite: 1 }]));
    expect(autre.status).toBe(201);
  });
});

describe('plafonds de quantité', () => {
  test('51 unités sur une ligne → 400 VALIDATION', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 500 });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 51 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('4 lignes de 50 (200 au total) → 201 ; 5 lignes de 50 (250) → 400 sur body.articles', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const ps = [];
    for (let i = 0; i < 5; i += 1) ps.push(await creerProduit(b.id, { stock: 500 }));
    const ok = await commander(b.slug, corps(ps.slice(0, 4).map((p) => ({ produit_id: p.id, quantite: 50 }))));
    expect(ok.status).toBe(201);
    const ko = await commander(b.slug, corps(ps.map((p) => ({ produit_id: p.id, quantite: 50 }))));
    expect(ko.status).toBe(400);
    expect(ko.body.code).toBe('VALIDATION');
    expect(JSON.stringify(ko.body)).toContain('body.articles');
    expect(JSON.stringify(ko.body)).toContain('200 articles maximum par commande.');
  });

  test('le total est calculé après fusion des lignes (même produit répété)', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id, { stock: 500 });
    const res = await commander(b.slug, corps(Array.from({ length: 5 }, () => ({ produit_id: p.id, quantite: 50 }))));
    expect(res.status).toBe(400);
  });
});

describe('chaînes optionnelles vides', () => {
  test("email '' et ville '  ' sont acceptés comme absents et stockés null", async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id);
    const p = await creerProduit(b.id);
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }], {
      client: client({ email: '', ville: '  ' }),
    }));
    expect(res.status).toBe(201);
    const c = await prismaAdmin.commande.findUnique({ where: { jeton_suivi: res.body.commande.jeton_suivi } });
    expect(c.client_email).toBeNull();
    expect(c.client_ville).toBeNull();
    expect(c.client_quartier).toBe('Kaloum');
    expect(c.client_details).toBe('Près du marché, portail bleu');
    const fiche = await prismaAdmin.clientBoutique.findFirst({ where: { boutique_id: b.id } });
    expect(fiche.email).toBeNull();
  });
});

describe('prix réduit à la commande', () => {
  const lancerPromo = (boutiqueId, extra = {}) => prismaAdmin.promotion.create({ data: {
    boutique_id: boutiqueId, titre: 'Fêtes', pourcentage: 20, portee: 'boutique',
    debut: new Date(Date.now() - 3600000), fin: new Date(Date.now() + JOUR_MS), ...extra,
  } });

  test('promo -20 % : 201, prix_unitaire réduit, prix_normal et promotion enregistrés', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p = await creerProduit(b.id, { prix: 150000n, stock: 5 });
    await lancerPromo(b.id);
    const res = await commanderSans(b.slug, { ...corps([{ produit_id: p.id, quantite: 2 }]), total_attendu: 240000 });
    expect(res.status).toBe(201);
    expect(res.body.commande.montant_total).toBe(240000);
    const a = await prismaAdmin.commandeArticle.findFirst({ where: { produit_id: p.id } });
    expect(a).toMatchObject({ prix_unitaire: 120000n, prix_normal: 150000n, sous_total: 240000n });
    const c = await prismaAdmin.commande.findFirst({ where: { boutique_id: b.id } });
    expect(c).toMatchObject({ promotion_titre: 'Fêtes', promotion_pourcentage: 20 });
  });

  test('total_attendu périmé : 409 PRIX_MODIFIE, rien décrémenté, aucun numéro consommé', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p = await creerProduit(b.id, { prix: 150000n, stock: 5 });
    await lancerPromo(b.id);
    const avant = (await prismaAdmin.boutique.findUnique({ where: { id: b.id } })).prochain_numero_commande;
    const res = await commanderSans(b.slug, { ...corps([{ produit_id: p.id, quantite: 2 }]), total_attendu: 300000 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PRIX_MODIFIE');
    expect(res.body.details.total).toBe(240000);
    expect(res.body.details.articles).toEqual([{ produit_id: p.id, prix_effectif: 120000, reduction: 20 }]);
    expect(await stock(p.id)).toBe(5);
    expect((await prismaAdmin.boutique.findUnique({ where: { id: b.id } })).prochain_numero_commande).toBe(avant);
    expect(await prismaAdmin.commande.count()).toBe(0);
  });

  test('sans total_attendu : 400 VALIDATION', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p = await creerProduit(b.id, { stock: 5 });
    const res = await commanderSans(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('sans promo : prix_normal égal au prix, aucune promotion sur la commande', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p = await creerProduit(b.id, { prix: 15000n, stock: 5 });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(res.status).toBe(201);
    const a = await prismaAdmin.commandeArticle.findFirst({ where: { produit_id: p.id } });
    expect(a).toMatchObject({ prix_unitaire: 15000n, prix_normal: 15000n });
    const c = await prismaAdmin.commande.findFirst({ where: { boutique_id: b.id } });
    expect(c.promotion_titre).toBeNull();
    expect(c.promotion_pourcentage).toBeNull();
  });

  test('promo qui ne réduit aucun article de la commande : aucune promotion enregistrée', async () => {
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
    const p = await creerProduit(b.id, { prix: 15000n, stock: 5 });
    const autre = await creerProduit(b.id, { prix: 15000n, stock: 5 });
    const promo = await lancerPromo(b.id, { portee: 'produits' });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: promo.id, produit_id: autre.id, boutique_id: b.id } });
    const res = await commander(b.slug, corps([{ produit_id: p.id, quantite: 1 }]));
    expect(res.status).toBe(201);
    const c = await prismaAdmin.commande.findFirst({ where: { boutique_id: b.id } });
    expect(c.promotion_titre).toBeNull();
  });
});
