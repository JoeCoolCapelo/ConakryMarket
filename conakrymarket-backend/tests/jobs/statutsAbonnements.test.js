const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { recalculerStatuts, appliquerTransition } = require('../../src/jobs/statutsAbonnements');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
const dans = (jours) => new Date(Date.now() + jours * JOUR_MS);
const statutDe = async (id) => (await prismaAdmin.boutique.findUnique({ where: { id } })).statut;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
});
afterAll(disconnect);

test('essai expiré → suspendue', async () => {
  const b = await creerBoutique({ statut: 'essai', date_fin_essai: dans(-1) });
  const { transitions } = await recalculerStatuts();
  expect(transitions).toEqual([{ boutique_id: b.id, de: 'essai', vers: 'suspendue' }]);
  expect(await statutDe(b.id)).toBe('suspendue');
});

test('active à 6 jours de l\'échéance → alerte', async () => {
  const b = await creerBoutique({ statut: 'active', date_fin_essai: null, date_fin_abonnement: dans(6) });
  const { transitions } = await recalculerStatuts();
  expect(transitions).toEqual([{ boutique_id: b.id, de: 'active', vers: 'alerte' }]);
  expect(await statutDe(b.id)).toBe('alerte');
});

test('suspendue dont l\'abonnement vient d\'être prolongé → active', async () => {
  const b = await creerBoutique({ statut: 'suspendue', date_fin_essai: dans(-30), date_fin_abonnement: dans(30) });
  const { transitions } = await recalculerStatuts();
  expect(transitions).toEqual([{ boutique_id: b.id, de: 'suspendue', vers: 'active' }]);
});

test('boutique bloquée par l\'admin : statut recalculé quand même', async () => {
  const b = await creerBoutique({ statut: 'active', bloquee_par_admin: true, date_fin_essai: null, date_fin_abonnement: dans(-1) });
  await recalculerStatuts();
  expect(await statutDe(b.id)).toBe('suspendue');
});

test('boutique déjà correcte → aucune transition ; second appel → vide', async () => {
  await creerBoutique({ statut: 'essai', date_fin_essai: dans(10) });
  await expect(recalculerStatuts()).resolves.toEqual({ transitions: [] });
  await creerBoutique({ statut: 'essai', date_fin_essai: dans(-1) });
  expect((await recalculerStatuts()).transitions).toHaveLength(1);
  await expect(recalculerStatuts()).resolves.toEqual({ transitions: [] });
});

test('parcourt toutes les pages', async () => {
  for (let i = 0; i < 3; i += 1) await creerBoutique({ statut: 'essai', date_fin_essai: dans(-1) });
  const { transitions } = await recalculerStatuts(new Date(), { taillePage: 2 });
  expect(transitions).toHaveLength(3);
});

test("une boutique modifiée après la lecture n'est pas écrasée", async () => {
  const b = await creerBoutique({ statut: 'essai', date_fin_essai: dans(-1) });
  const lue = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
  // Validation d'admin entre la lecture et l'écriture.
  await prismaAdmin.boutique.update({ where: { id: b.id }, data: { date_fin_abonnement: dans(30) } });
  await expect(appliquerTransition(lue, 'suspendue')).resolves.toBe(false);
  expect(await statutDe(b.id)).toBe('essai');
  const fraiche = await prismaAdmin.boutique.findUnique({ where: { id: b.id } });
  await expect(appliquerTransition(fraiche, 'active')).resolves.toBe(true);
});
