const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { expirerCommandes } = require('../../src/jobs/expirationCommandes');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

const HEURE_MS = 60 * 60 * 1000;
const ilYa = (heures) => new Date(Date.now() - heures * HEURE_MS);

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
});
afterAll(disconnect);

const stock = async (id) => (await prismaAdmin.produit.findUnique({ where: { id } })).stock;
const statut = async (id) => (await prismaAdmin.commande.findUnique({ where: { id } })).statut;
const historique = (id, s) => prismaAdmin.commandeHistorique.findMany({ where: { commande_id: id, statut: s } });

async function commandeAge(heures, { boutiqueOverrides, statutCommande = 'nouvelle' } = {}) {
  const boutique = await creerBoutique(boutiqueOverrides);
  const produit = await creerProduit(boutique.id, { stock: 10 });
  const commande = await creerCommande(boutique.id, {
    statut: statutCommande, articles: [{ produit, quantite: 3 }], cree_le: ilYa(heures),
  });
  return { boutique, produit, commande };
}

test('nouvelle de 73 h → annulee, stock remis, historique par systeme', async () => {
  const { produit, commande } = await commandeAge(73);
  expect(await stock(produit.id)).toBe(7);
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 1, ignorees: 0 });
  expect(await statut(commande.id)).toBe('annulee');
  expect(await stock(produit.id)).toBe(10);
  const h = await historique(commande.id, 'annulee');
  expect(h).toHaveLength(1);
  expect(h[0].par).toBe('systeme');
});

test('nouvelle de 71 h → inchangée', async () => {
  const { produit, commande } = await commandeAge(71);
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 0, ignorees: 0 });
  expect(await statut(commande.id)).toBe('nouvelle');
  expect(await stock(produit.id)).toBe(7);
});

test('confirmee de 100 h → inchangée', async () => {
  const { commande } = await commandeAge(100, { statutCommande: 'confirmee' });
  await expirerCommandes();
  expect(await statut(commande.id)).toBe('confirmee');
});

test('boutique suspendue (essai expiré, sans abonnement) → commande inchangée', async () => {
  const { commande } = await commandeAge(100, { boutiqueOverrides: { date_fin_essai: ilYa(24) } });
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 0, ignorees: 1 });
  expect(await statut(commande.id)).toBe('nouvelle');
});

test('boutique bloquée par un administrateur → commande inchangée', async () => {
  const { commande } = await commandeAge(100, { boutiqueOverrides: { bloquee_par_admin: true } });
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 0, ignorees: 0 });
  expect(await statut(commande.id)).toBe('nouvelle');
});

test('second appel immédiat → { expirees: 0 }', async () => {
  await commandeAge(100);
  expect((await expirerCommandes()).expirees).toBe(1);
  expect((await expirerCommandes()).expirees).toBe(0);
});

test("des commandes ignorées plus nombreuses qu'une page ne bloquent pas celles d'une boutique saine", async () => {
  const suspendue = await creerBoutique({ date_fin_essai: ilYa(24) });
  const p = await creerProduit(suspendue.id, { stock: 10 });
  const ignoreesIds = [];
  for (let i = 0; i < 3; i += 1) {
    ignoreesIds.push((await creerCommande(suspendue.id, { articles: [{ produit: p, quantite: 1 }], cree_le: ilYa(200 - i) })).id);
  }
  const { commande } = await commandeAge(80);
  await expect(expirerCommandes(new Date(), { taillePage: 2 })).resolves.toEqual({ expirees: 1, ignorees: 3 });
  expect(await statut(commande.id)).toBe('annulee');
  for (const id of ignoreesIds) expect(await statut(id)).toBe('nouvelle');
});

test('une erreur inattendue est journalisée et les commandes suivantes sont traitées', async () => {
  const a = await commandeAge(100);
  const b = await commandeAge(90);
  const service = require('../../src/modules/commandes/commande.service');
  const original = service.changerStatut;
  const erreur = jest.spyOn(console, 'error').mockImplementation(() => {});
  // Pagination par id (uuid aléatoire) : l'ordre de traitement est indéterminé, on cible donc la commande a.
  const spy = jest.spyOn(service, 'changerStatut').mockImplementation(async (...args) => {
    if (args[1] === a.commande.id) throw new Error('boum');
    return original(...args);
  });
  try {
    const res = await expirerCommandes();
    expect(res.expirees).toBe(1);
    expect(erreur).toHaveBeenCalled();
    expect(await statut(a.commande.id)).toBe('nouvelle');
    expect(await statut(b.commande.id)).toBe('annulee');
  } finally {
    spy.mockRestore();
    erreur.mockRestore();
    expect(service.changerStatut).toBe(original);
  }
});

test("expiration et annulation marchand simultanées → stock remis une fois, une seule ligne 'annulee'", async () => {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id });
  const produit = await creerProduit(boutique.id, { stock: 10 });
  const commande = await creerCommande(boutique.id, { articles: [{ produit, quantite: 3 }], cree_le: ilYa(80) });
  const app = createApp();
  const [job, http] = await Promise.all([
    expirerCommandes(),
    request(app).patch(`/api/marchand/commandes/${commande.id}/statut`)
      .set('Authorization', jetonMarchand(user)).send({ statut: 'annulee' }),
  ]);
  expect(job.expirees + job.ignorees).toBe(1);
  expect([200, 409]).toContain(http.status);
  if (http.status === 409) expect(['STATUT_CONFLIT', 'TRANSITION_INVALIDE']).toContain(http.body.code);
  expect(await statut(commande.id)).toBe('annulee');
  expect(await stock(produit.id)).toBe(10);
  expect(await historique(commande.id, 'annulee')).toHaveLength(1);
});

test('cree_le à la microseconde et commandes ignorées : la pagination se termine avec les bons comptages', async () => {
  const suspendue = await creerBoutique({ date_fin_essai: ilYa(24) });
  const p = await creerProduit(suspendue.id, { stock: 10 });
  const ignorees = [];
  for (let i = 0; i < 3; i += 1) {
    ignorees.push(await creerCommande(suspendue.id, { articles: [{ produit: p, quantite: 1 }] }));
  }
  for (const c of ignorees) {
    await prismaAdmin.$executeRaw`UPDATE commandes SET cree_le = now() - interval '100 hours' + interval '1 microsecond' WHERE id = ${c.id}::uuid`;
  }
  const { commande } = await commandeAge(80);
  await expect(expirerCommandes(new Date(), { taillePage: 1 })).resolves.toEqual({ expirees: 1, ignorees: 3 });
  expect(await statut(commande.id)).toBe('annulee');
}, 20000);

test('boutique réactivée il y a 1 h : commande nouvelle de 120 h inchangée', async () => {
  const { commande } = await commandeAge(120, { boutiqueOverrides: { reactivee_le: ilYa(1) } });
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 0, ignorees: 0 });
  expect(await statut(commande.id)).toBe('nouvelle');
});

test('boutique réactivée il y a 73 h : commande nouvelle de 120 h annulée', async () => {
  const { commande } = await commandeAge(120, { boutiqueOverrides: { reactivee_le: ilYa(73) } });
  await expect(expirerCommandes()).resolves.toEqual({ expirees: 1, ignorees: 0 });
  expect(await statut(commande.id)).toBe('annulee');
});
