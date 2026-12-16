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

const commander = async (slug, articles, client = {}, prix = 5000) => {
  const res = await request(app).post(`/api/vitrine/${slug}/commandes`).send({
    client: { nom: 'Mariama Diallo', telephone: '621234567', email: 'mariama@example.com', ville: 'Conakry', quartier: 'Kaloum', details: 'Près du marché, portail bleu', ...client },
    mode_paiement: 'orange_money',
    articles,
    total_attendu: articles.reduce((s, a) => s + prix * a.quantite, 0),
  });
  expect(res.status).toBe(201);
  return res.body.commande.jeton_suivi;
};
const livrer = (jeton) => prismaAdmin.commande.update({ where: { jeton_suivi: jeton }, data: { statut: 'livree' } });
const suivi = (slug, jeton) => request(app).get(`/api/vitrine/${slug}/suivi/${jeton}`);
const donnerAvis = (slug, jeton, corps) => request(app).post(`/api/vitrine/${slug}/suivi/${jeton}/avis`).send(corps);

async function boutiqueAvecProduits(n = 1) {
  const b = await creerBoutique();
  await creerMoyenPaiement(b.id, { type: 'orange_money', numero: '+224620112233' });
  const produits = [];
  for (let i = 0; i < n; i += 1) produits.push(await creerProduit(b.id, { prix: 5000n, stock: 20 }));
  return { b, produits };
}

describe('suivi d\'une commande en promo', () => {
  test('expose prix_normal par article et la promotion de la commande', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const maintenant = Date.now();
    await prismaAdmin.promotion.create({ data: {
      boutique_id: b.id, titre: 'Fêtes', pourcentage: 20, portee: 'boutique',
      debut: new Date(maintenant - 3600000), fin: new Date(maintenant + 86400000),
    } });
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }], {}, 4000);
    const { commande } = (await suivi(b.slug, jeton)).body;
    expect(commande.promotion).toEqual({ titre: 'Fêtes', pourcentage: 20 });
    expect(commande.articles[0]).toMatchObject({ prix_unitaire: 4000, prix_normal: 5000 });
  });
});

describe('suivi', () => {
  test('nominal : 200, contenu attendu, aucune donnée sensible', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 2 }]);
    const res = await suivi(b.slug, jeton);
    expect(res.status).toBe(200);
    const { commande, boutique, instructions_paiement, avis_possibles } = res.body;
    expect(commande.reference).toBe('CMD-0001');
    expect(commande.statut).toBe('nouvelle');
    expect(commande.promotion).toBeNull();
    expect(commande.montant_total).toBe(10000);
    expect(commande.client).toEqual({ nom: 'Mariama Diallo', ville: 'Conakry', quartier: 'Kaloum' });
    expect(commande.articles).toEqual([
      { produit_id: p.id, nom: p.nom, prix_unitaire: 5000, prix_normal: null, quantite: 2, sous_total: 10000 },
    ]);
    expect(commande.historique).toHaveLength(1);
    expect(commande.historique[0].statut).toBe('nouvelle');
    expect(boutique).toMatchObject({ nom: b.nom, disponible: true });
    expect(Object.keys(boutique).sort()).toEqual(
      ['adresse', 'disponible', 'logo_url', 'nom', 'telephone', 'ville', 'whatsapp']);
    expect(instructions_paiement).toEqual({
      type: 'orange_money', numero: '+224620112233', montant_total: 10000, reference: 'CMD-0001',
    });
    expect(avis_possibles).toEqual([]);
    const texte = JSON.stringify(res.body);
    expect(texte).not.toContain('client_telephone');
    expect(texte).not.toContain('621234567');
    expect(texte).not.toContain('mariama@example.com');
    expect(texte).not.toContain('"par"');
  });

  test('boutique suspendue après la commande : suivi lisible, avis_possibles vide, avis refusé', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    await livrer(jeton);
    await prismaAdmin.boutique.update({
      where: { id: b.id },
      data: { statut: 'essai', date_fin_essai: new Date(Date.now() - 30 * JOUR_MS) },
    });
    const res = await suivi(b.slug, jeton);
    expect(res.status).toBe(200);
    expect(res.body.boutique.disponible).toBe(false);
    expect(res.body.avis_possibles).toEqual([]);
    const avis = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 5 });
    expect(avis.status).toBe(403);
    expect(avis.body.code).toBe('BOUTIQUE_INDISPONIBLE');
  });

  test('boutique bloquée par l\'admin : même comportement', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    await livrer(jeton);
    await prismaAdmin.boutique.update({ where: { id: b.id }, data: { bloquee_par_admin: true } });
    const res = await suivi(b.slug, jeton);
    expect(res.status).toBe(200);
    expect(res.body.boutique.disponible).toBe(false);
    expect(res.body.avis_possibles).toEqual([]);
    const avis = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 5 });
    expect(avis.status).toBe(403);
    expect(avis.body.code).toBe('BOUTIQUE_INDISPONIBLE');
  });

  test('jeton de forme invalide → 404 COMMANDE_INTROUVABLE', async () => {
    const { b } = await boutiqueAvecProduits();
    const res = await suivi(b.slug, 'abc');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('COMMANDE_INTROUVABLE');
    expect(res.body.message).toBe('Commande introuvable.');
  });

  test('jeton inconnu → 404 ; jeton d\'une autre boutique → 404 (isolation)', async () => {
    const { b: a } = await boutiqueAvecProduits();
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    expect((await suivi(a.slug, 'A'.repeat(32))).status).toBe(404);
    const croise = await suivi(a.slug, jeton);
    expect(croise.status).toBe(404);
    expect(croise.body.code).toBe('COMMANDE_INTROUVABLE');
    const avisCroise = await donnerAvis(a.slug, jeton, { produit_id: p.id, note: 3 });
    expect(avisCroise.status).toBe(404);
  });
});

describe('avis', () => {
  test('commande non livrée → avis_possibles vide et dépôt 403 AVIS_NON_AUTORISE', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    expect((await suivi(b.slug, jeton)).body.avis_possibles).toEqual([]);
    const res = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 4 });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AVIS_NON_AUTORISE');
    expect(res.body.message).toBe('Vous pourrez donner votre avis une fois la commande livrée.');
  });

  test('livrée, 2 produits : dépôt 201, note_moyenne, avis_possibles réduit, doublon 409', async () => {
    const { b, produits: [p1, p2] } = await boutiqueAvecProduits(2);
    const jeton = await commander(b.slug, [{ produit_id: p1.id, quantite: 1 }, { produit_id: p2.id, quantite: 1 }]);
    await livrer(jeton);
    const avant = await suivi(b.slug, jeton);
    expect(avant.body.avis_possibles).toHaveLength(2);

    const res = await donnerAvis(b.slug, jeton, { produit_id: p1.id, note: 4, commentaire: 'Très bien' });
    expect(res.status).toBe(201);
    expect(res.body.avis).toMatchObject({ produit_id: p1.id, note: 4, commentaire: 'Très bien', nom_client: 'Mariama D.' });
    expect(res.body.avis.cree_le).toBeDefined();
    expect((await prismaAdmin.produit.findUnique({ where: { id: p1.id } })).note_moyenne).toBe(4);

    const apres = await suivi(b.slug, jeton);
    expect(apres.body.avis_possibles).toEqual([{ produit_id: p2.id, nom: p2.nom }]);

    const doublon = await donnerAvis(b.slug, jeton, { produit_id: p1.id, note: 1 });
    expect(doublon.status).toBe(409);
    expect(doublon.body.code).toBe('AVIS_EXISTANT');
    expect(await prismaAdmin.avis.count()).toBe(1);
  });

  test('produit non commandé ou d\'une autre boutique → 400 PRODUIT_HORS_COMMANDE ; note 6 → 400 VALIDATION', async () => {
    const { b, produits: [p1, p2] } = await boutiqueAvecProduits(2);
    const autre = await creerBoutique();
    const pAutre = await creerProduit(autre.id);
    const jeton = await commander(b.slug, [{ produit_id: p1.id, quantite: 1 }]);
    await livrer(jeton);
    for (const id of [p2.id, pAutre.id]) {
      const res = await donnerAvis(b.slug, jeton, { produit_id: id, note: 4 });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('PRODUIT_HORS_COMMANDE');
    }
    const invalide = await donnerAvis(b.slug, jeton, { produit_id: p1.id, note: 6 });
    expect(invalide.status).toBe(400);
    expect(invalide.body.code).toBe('VALIDATION');
    const extra = await donnerAvis(b.slug, jeton, { produit_id: p1.id, note: 4, masque: true });
    expect(extra.status).toBe(400);
  });

  test('moyenne sur deux commandes ; un avis masqué n\'entre pas dans la moyenne', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const j1 = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    const j2 = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }], { telephone: '622345678' });
    const j3 = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }], { telephone: '623456789' });
    await Promise.all([livrer(j1), livrer(j2), livrer(j3)]);
    expect((await donnerAvis(b.slug, j1, { produit_id: p.id, note: 5 })).status).toBe(201);
    expect((await donnerAvis(b.slug, j2, { produit_id: p.id, note: 2 })).status).toBe(201);
    expect((await prismaAdmin.produit.findUnique({ where: { id: p.id } })).note_moyenne).toBe(3.5);

    await prismaAdmin.avis.updateMany({ where: { note: 2 }, data: { masque: true } });
    expect((await donnerAvis(b.slug, j3, { produit_id: p.id, note: 3 })).status).toBe(201);
    expect((await prismaAdmin.produit.findUnique({ where: { id: p.id } })).note_moyenne).toBe(4);
  });
});

describe('avis : chaînes vides et limiteur', () => {
  test("commentaire '' → stocké null", async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    await livrer(jeton);
    const res = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 5, commentaire: '   ' });
    expect(res.status).toBe(201);
    expect(res.body.avis.commentaire).toBeNull();
    expect((await prismaAdmin.avis.findFirst()).commentaire).toBeNull();
  });

  test('limiteur d avis propre (30), distinct de celui des commandes', async () => {
    const { b, produits: [p] } = await boutiqueAvecProduits();
    const jeton = await commander(b.slug, [{ produit_id: p.id, quantite: 1 }]);
    for (let i = 0; i < 30; i += 1) {
      const res = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 6 });
      expect(res.status).toBe(400);
    }
    const res = await donnerAvis(b.slug, jeton, { produit_id: p.id, note: 6 });
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('TROP_DE_REQUETES');
  });
});
