const { resetDb, disconnect } = require('../helpers/db');
const { prismaAdmin } = require('../../src/core/db/admin');
const { appliquerDefauts } = require('../../src/modules/reglages/defaults');
const { creerOuPromouvoirAdmin } = require('../../scripts/lib/creerAdmin');

beforeEach(async () => {
  await resetDb();
  await prismaAdmin.reglagePlateforme.deleteMany();
  await prismaAdmin.formule.deleteMany();
});
afterAll(disconnect);

describe('appliquerDefauts', () => {
  test('crée formules et réglages, de façon idempotente', async () => {
    await appliquerDefauts(prismaAdmin);
    await appliquerDefauts(prismaAdmin);
    expect(await prismaAdmin.formule.count()).toBe(2);
    const essai = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'duree_essai_jours' } });
    const seuil = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'seuil_alerte_jours' } });
    expect(essai.valeur).toBe(14);
    expect(seuil.valeur).toBe(7);
  });
});

describe('creerOuPromouvoirAdmin', () => {
  test('crée un admin avec email normalisé, puis promeut un marchand existant', async () => {
    const a = await creerOuPromouvoirAdmin(prismaAdmin, { email: '  Chef@Test.LOCAL ', nom: 'Chef', motDePasse: 'motdepasse-ok' });
    expect(a.email).toBe('chef@test.local');
    expect(a.role).toBe('admin');
    const m = await prismaAdmin.utilisateur.create({
      data: { nom: 'M', email: 'm@test.local', mot_de_passe_hash: 'x', role: 'marchand' },
    });
    const p = await creerOuPromouvoirAdmin(prismaAdmin, { email: 'M@test.local', nom: 'M', motDePasse: 'autre-mdp-ok' });
    expect(p.id).toBe(m.id);
    expect(p.role).toBe('admin');
    expect(await prismaAdmin.utilisateur.count()).toBe(2);
  });

  test('refuse un mot de passe de moins de 8 caractères', async () => {
    await expect(
      creerOuPromouvoirAdmin(prismaAdmin, { email: 'a@test.local', nom: 'A', motDePasse: 'court' }),
    ).rejects.toThrow(/8 caractères/);
  });
});
