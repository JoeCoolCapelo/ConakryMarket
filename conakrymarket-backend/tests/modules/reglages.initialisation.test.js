// Données de base créées au démarrage du serveur sur une base neuve (jamais passée par le seed).
const { prismaAdmin } = require('../../src/core/db/admin');
const { initialiserDonneesDeBase, FORMULES, REGLAGES } = require('../../src/modules/reglages/defaults');
const { resetDb, disconnect } = require('../helpers/db');

const viderBase = () => prismaAdmin.$executeRawUnsafe('TRUNCATE TABLE "public"."formules", "public"."reglages_plateforme" RESTART IDENTITY CASCADE');

beforeEach(resetDb);
afterAll(async () => { await resetDb(); await disconnect(); });

test('base neuve : formules et réglages par défaut créés', async () => {
  await viderBase();
  const r = await initialiserDonneesDeBase(prismaAdmin);
  expect(r.formulesCreees).toBe(FORMULES.length);
  expect((await prismaAdmin.formule.findMany({ orderBy: { ordre: 'asc' } })).map((f) => f.nom)).toEqual(['Starter', 'Pro']);
  expect(await prismaAdmin.reglagePlateforme.count()).toBe(Object.keys(REGLAGES).length);
});

test('relancé : rien n\'est recréé ni écrasé (formule renommée, réglage modifié)', async () => {
  await prismaAdmin.formule.update({ where: { nom: 'Starter' }, data: { nom: 'Essentiel' } });
  await prismaAdmin.reglagePlateforme.update({ where: { cle: 'duree_essai_jours' }, data: { valeur: 30 } });
  const r = await initialiserDonneesDeBase(prismaAdmin);
  expect(r.formulesCreees).toBe(0);
  expect((await prismaAdmin.formule.findMany({ orderBy: { ordre: 'asc' } })).map((f) => f.nom)).toEqual(['Essentiel', 'Pro']);
  expect((await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'duree_essai_jours' } })).valeur).toBe(30);
});

test('réglage manquant : seul lui est ajouté', async () => {
  await prismaAdmin.reglagePlateforme.delete({ where: { cle: 'contact_email' } });
  await initialiserDonneesDeBase(prismaAdmin);
  expect((await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'contact_email' } })).valeur).toBe('');
});
