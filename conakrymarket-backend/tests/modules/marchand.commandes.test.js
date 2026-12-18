const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { changerStatut } = require('../../src/modules/commandes/commande.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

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

const url = (id = '', qs = '') => `/api/marchand/commandes${id ? `/${id}` : ''}${qs}`;
const get = (auth, id, qs) => request(app).get(url(id, qs)).set('Authorization', auth);
const patchStatut = (auth, id, statut) =>
  request(app).patch(`${url(id)}/statut`).set('Authorization', auth).send({ statut });
const INCONNU = '00000000-0000-4000-8000-000000000000';
const stock = async (id) => (await prismaAdmin.produit.findUnique({ where: { id } })).stock;

describe('liste', () => {
  test('GET → commandes triées par cree_le décroissant, forme et pagination', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const ancienne = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], cree_le: new Date(Date.now() - 3600 * 1000),
    });
    const recente = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 2 }] });
    const res = await get(auth, '', '?par_page=1');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 2, page: 1, par_page: 1 });
    expect(res.body.commandes).toHaveLength(1);
    expect(Object.keys(res.body.commandes[0]).sort()).toEqual([
      'client_nom', 'client_telephone', 'cree_le', 'id', 'mode_paiement', 'montant_total', 'numero', 'reference', 'statut',
    ]);
    expect(res.body.commandes[0]).toMatchObject({ id: recente.id, numero: 2, reference: 'CMD-0002', montant_total: 20000 });
    const page2 = await get(auth, '', '?par_page=1&page=2');
    expect(page2.body.commandes[0].id).toBe(ancienne.id);
  });

  test('GET ?statut=nouvelle ne liste que celles-là ; statut invalide → 400', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const n = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    await creerCommande(boutique.id, { statut: 'livree', articles: [{ produit: p, quantite: 1 }] });
    await creerCommande(boutique.id, { statut: 'annulee', articles: [{ produit: p, quantite: 1 }] });
    const res = await get(auth, '', '?statut=nouvelle');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.commandes.map((c) => c.id)).toEqual([n.id]);
    const mauvais = await get(auth, '', '?statut=expediee');
    expect(mauvais.status).toBe(400);
    expect(mauvais.body.code).toBe('VALIDATION');
  });

  test('GET ?q : référence CMD-0002, numéro seul, nom et téléphone insensibles à la casse', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const c1 = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], client: { nom: 'Mariama Diallo', telephone: '+224621111111' },
    });
    const c2 = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], client: { nom: 'Ibrahima Sow', telephone: '+224622222222' },
    });
    const ids = async (q) => (await get(auth, '', `?q=${encodeURIComponent(q)}`)).body.commandes.map((c) => c.id);
    expect(await ids('CMD-0002')).toEqual([c2.id]);
    expect(await ids('cmd-2')).toEqual([c2.id]);
    expect(await ids('1')).toEqual([c1.id]);
    expect(await ids('99999999999')).toEqual([]);
    expect(await ids('mariama')).toEqual([c1.id]);
    expect(await ids('2222')).toEqual([c2.id]); // chiffres : numéro exact OU téléphone
    expect(await ids('+22462222')).toEqual([c2.id]);
  });

  test('GET ?q : téléphone saisi avec espaces, +224, 00224 ; CMD-n exact seulement', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const c1 = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], client: { nom: 'Mariama Diallo', telephone: '+224621111111' },
    });
    const c2 = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], client: { nom: 'Ibrahima Sow', telephone: '+224622222222' },
    });
    const ids = async (q) => (await get(auth, '', `?q=${encodeURIComponent(q)}`)).body.commandes.map((c) => c.id);
    expect(await ids('622 22 22 22')).toEqual([c2.id]);
    expect(await ids('+224622222222')).toEqual([c2.id]);
    expect(await ids('00224 622-22-22-22')).toEqual([c2.id]);
    expect(await ids('622222222')).toEqual([c2.id]);
    expect(await ids('(622) 22.22.22')).toEqual([c2.id]);
    expect(await ids('CMD-0002')).toEqual([c2.id]);
    expect(await ids('  cmd-0001 ')).toEqual([c1.id]);
    expect(await ids('CMD-622222222')).toEqual([]); // CMD- : numéro seulement, jamais le téléphone
  });

  test('les commandes de B ne sont pas listées', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const p = await creerProduit(b.boutique.id);
    await creerCommande(b.boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    const res = await get(a.auth);
    expect(res.body).toMatchObject({ commandes: [], total: 0 });
  });
});

describe('détail', () => {
  test('GET /:id → snapshot client, articles, historique croissant, référence et lien de suivi', async () => {
    const { boutique, user, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { nom: 'Pagne', prix: 15000n });
    const c = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 2 }], client: { nom: 'Mariama', telephone: '+224621111111' },
    });
    await patchStatut(auth, c.id, 'confirmee');
    const res = await get(auth, c.id);
    expect(res.status).toBe(200);
    const d = res.body.commande;
    expect(d).toMatchObject({
      id: c.id, numero: 1, reference: 'CMD-0001', statut: 'confirmee', montant_total: 30000,
      mode_paiement: 'orange_money', lien_suivi: `/b/${boutique.slug}/suivi/${c.jeton_suivi}`,
      client: { id: c.client_id, nom: 'Mariama', telephone: '+224621111111' },
    });
    expect(d.articles).toEqual([
      expect.objectContaining({ produit_id: p.id, nom: 'Pagne', prix_unitaire: 15000, prix_normal: null, quantite: 2, sous_total: 30000 }),
    ]);
    expect(d.promotion).toBeNull();
    expect(d.historique.map((h) => [h.statut, h.par])).toEqual([['nouvelle', 'client'], ['confirmee', user.id]]);
  });

  test('GET /:id → photo de chaque article (1re photo du produit) ; null si le produit est supprimé ou sans photo', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const avecPhotos = await creerProduit(boutique.id, { nom: 'A robe', images: ['https://res.cloudinary.com/x/robe1.jpg', 'https://res.cloudinary.com/x/robe2.jpg'] });
    const sansPhoto = await creerProduit(boutique.id, { nom: 'B sac', images: [] });
    const supprime = await creerProduit(boutique.id, { nom: 'C pagne', images: ['https://res.cloudinary.com/x/pagne.jpg'] });
    const c = await creerCommande(boutique.id, { articles: [{ produit: avecPhotos, quantite: 1 }, { produit: sansPhoto, quantite: 1 }, { produit: supprime, quantite: 1 }] });
    await prismaAdmin.commandeArticle.updateMany({ where: { commande_id: c.id, produit_id: supprime.id }, data: { produit_id: null } });
    const d = (await get(auth, c.id)).body.commande;
    expect(d.articles.map((a) => [a.nom, a.image])).toEqual([
      ['A robe', 'https://res.cloudinary.com/x/robe1.jpg'], ['B sac', null], ['C pagne', null],
    ]);
  });

  test('GET /:id d\'une commande en promo → prix_normal par article et promotion', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 150000n });
    const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    await prismaAdmin.commandeArticle.updateMany({ where: { commande_id: c.id }, data: { prix_unitaire: 120000n, prix_normal: 150000n, sous_total: 120000n } });
    await prismaAdmin.commande.update({ where: { id: c.id }, data: { promotion_titre: 'Fêtes', promotion_pourcentage: 20 } });
    const d = (await get(auth, c.id)).body.commande;
    expect(d.promotion).toEqual({ titre: 'Fêtes', pourcentage: 20 });
    expect(d.articles[0]).toMatchObject({ prix_unitaire: 120000, prix_normal: 150000 });
  });

  test('commande de B ou inconnue → 404 sur GET et PATCH, rien modifié', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const p = await creerProduit(b.boutique.id);
    const cb = await creerCommande(b.boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    for (const id of [cb.id, INCONNU]) {
      const lu = await get(a.auth, id);
      expect(lu.status).toBe(404);
      expect(lu.body.code).toBe('COMMANDE_INTROUVABLE');
      const maj = await patchStatut(a.auth, id, 'annulee');
      expect(maj.status).toBe(404);
      expect(maj.body.code).toBe('COMMANDE_INTROUVABLE');
    }
    expect((await prismaAdmin.commande.findUnique({ where: { id: cb.id } })).statut).toBe('nouvelle');
    expect(await stock(p.id)).toBe(9);
  });

  test('id non uuid → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    expect((await get(auth, 'pas-un-uuid')).status).toBe(400);
  });
});

describe('changement de statut', () => {
  test('PATCH nouvelle → livree → 200, historique de 2 lignes, la seconde par le marchand', async () => {
    const { boutique, user, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    const res = await patchStatut(auth, c.id, 'livree');
    expect(res.status).toBe(200);
    expect(res.body.commande).toMatchObject({ id: c.id, statut: 'livree' });
    const historique = await prismaAdmin.commandeHistorique.findMany({ where: { commande_id: c.id }, orderBy: { date: 'asc' } });
    expect(historique).toHaveLength(2);
    expect(historique[1]).toMatchObject({ statut: 'livree', par: user.id });
    expect(await stock(p.id)).toBe(9);
  });

  test('livree → annulee et même statut → 409 TRANSITION_INVALIDE, rien modifié', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const livree = await creerCommande(boutique.id, { statut: 'livree', articles: [{ produit: p, quantite: 1 }] });
    const res = await patchStatut(auth, livree.id, 'annulee');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRANSITION_INVALIDE');
    const nouvelle = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    expect((await patchStatut(auth, nouvelle.id, 'nouvelle')).body.code).toBe('TRANSITION_INVALIDE');
    expect(await stock(p.id)).toBe(8);
    expect(await prismaAdmin.commandeHistorique.count()).toBe(2);
  });

  test('statut invalide dans le corps → 400 VALIDATION', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    const res = await patchStatut(auth, c.id, 'expediee');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('changerStatut avec attendu différent du statut actuel → 409 STATUT_CONFLIT', async () => {
    const { boutique } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const c = await creerCommande(boutique.id, { statut: 'confirmee', articles: [{ produit: p, quantite: 1 }] });
    await expect(changerStatut(boutique.id, c.id, 'annulee', { par: 'systeme', attendu: 'nouvelle' }))
      .rejects.toMatchObject({ statusCode: 409, code: 'STATUT_CONFLIT' });
    expect(await stock(p.id)).toBe(9);
    const ok = await changerStatut(boutique.id, c.id, 'annulee', { par: 'systeme', attendu: 'confirmee' });
    expect(ok.commande.statut).toBe('annulee');
    expect(await stock(p.id)).toBe(10);
    const h = await prismaAdmin.commandeHistorique.findMany({ where: { commande_id: c.id, statut: 'annulee' } });
    expect(h.map((x) => x.par)).toEqual(['systeme']);
  });
});

describe('annulation', () => {
  test('annulation de 3 unités → stock 7 → 10, fiche client 1 → 0 commande et 0 GNF', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { stock: 10 });
    const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 3 }] });
    expect(await stock(p.id)).toBe(7);
    const avant = await prismaAdmin.clientBoutique.findUnique({ where: { id: c.client_id } });
    expect(avant).toMatchObject({ nb_commandes: 1, total_achats: 30000n });
    const res = await patchStatut(auth, c.id, 'annulee');
    expect(res.status).toBe(200);
    expect(res.body.commande.statut).toBe('annulee');
    expect(await stock(p.id)).toBe(10);
    const apres = await prismaAdmin.clientBoutique.findUnique({ where: { id: c.client_id } });
    expect(apres).toMatchObject({ nb_commandes: 0, total_achats: 0n });
  });

  test('annulation alors qu\'un des deux produits a été supprimé → 200, l\'autre retrouve son stock', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p1 = await creerProduit(boutique.id, { stock: 10 });
    const p2 = await creerProduit(boutique.id, { stock: 10 });
    const c = await creerCommande(boutique.id, { articles: [{ produit: p1, quantite: 2 }, { produit: p2, quantite: 4 }] });
    const supp = await request(app).delete(`/api/marchand/produits/${p1.id}`).set('Authorization', auth);
    expect(supp.status).toBe(204);
    const res = await patchStatut(auth, c.id, 'annulee');
    expect(res.status).toBe(200);
    expect(await stock(p2.id)).toBe(10);
    expect(await prismaAdmin.produit.findUnique({ where: { id: p1.id } })).toBeNull();
  });

  test('deux annulations simultanées → [200, 409], stock remis une seule fois, une seule ligne annulee', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { stock: 10 });
    const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 3 }] });
    const reponses = await Promise.all([patchStatut(auth, c.id, 'annulee'), patchStatut(auth, c.id, 'annulee')]);
    expect(reponses.map((r) => r.status).sort()).toEqual([200, 409]);
    const conflit = reponses.find((r) => r.status === 409);
    expect(['STATUT_CONFLIT', 'TRANSITION_INVALIDE']).toContain(conflit.body.code);
    expect(await stock(p.id)).toBe(10);
    expect(await prismaAdmin.commandeHistorique.count({ where: { commande_id: c.id, statut: 'annulee' } })).toBe(1);
    const fiche = await prismaAdmin.clientBoutique.findUnique({ where: { id: c.client_id } });
    expect(fiche).toMatchObject({ nb_commandes: 0, total_achats: 0n });
  });

  test('annulation après une autre commande du même client : compteurs décrémentés d\'une seule commande', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { stock: 10 });
    const c1 = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 2 }] });
    expect((await patchStatut(auth, c1.id, 'annulee')).status).toBe(200);
    const fiche = await prismaAdmin.clientBoutique.findUnique({ where: { id: c1.client_id } });
    expect(fiche).toMatchObject({ nb_commandes: 1, total_achats: 20000n });
    expect(await stock(p.id)).toBe(8);
  });
});
