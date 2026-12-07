const { resetDb, disconnect } = require('../helpers/db');
const { prismaAdmin } = require('../../src/core/db/admin');
const { appliquerDefauts } = require('../../src/modules/reglages/defaults');
const bcrypt = require('bcryptjs');
const { executerSeed } = require('../../prisma/seed');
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

  test('promouvoir un utilisateur existant conserve son mot de passe', async () => {
    const hash = await bcrypt.hash('ancien-mdp-ok', 4);
    await prismaAdmin.utilisateur.create({ data: { nom: 'M', email: 'p@test.local', mot_de_passe_hash: hash, role: 'marchand' } });
    const r = await creerOuPromouvoirAdmin(prismaAdmin, { email: 'p@test.local', motDePasse: 'nouveau-mdp-ok' });
    expect(r.action).toBe('promu');
    const apres = await prismaAdmin.utilisateur.findUnique({ where: { email: 'p@test.local' } });
    expect(apres.role).toBe('admin');
    expect(apres.mot_de_passe_hash).toBe(hash);
    expect(await bcrypt.compare('ancien-mdp-ok', apres.mot_de_passe_hash)).toBe(true);
  });

  test('relancer le seed ne change pas le hash d\'un admin existant', async () => {
    const silence = jest.spyOn(console, 'log').mockImplementation(() => {});
    const env = { ADMIN_EMAIL: 's@test.local', ADMIN_PASSWORD: 'premier-mdp-ok' };
    await executerSeed(prismaAdmin, env);
    const avant = await prismaAdmin.utilisateur.findUnique({ where: { email: 's@test.local' } });
    await executerSeed(prismaAdmin, { ...env, ADMIN_PASSWORD: 'second-mdp-ok' });
    silence.mockRestore();
    const apres = await prismaAdmin.utilisateur.findUnique({ where: { email: 's@test.local' } });
    expect(apres.mot_de_passe_hash).toBe(avant.mot_de_passe_hash);
    expect(await prismaAdmin.utilisateur.count({ where: { role: 'admin' } })).toBe(1);
  });

  test('reinitialiserMdp change explicitement le hash', async () => {
    await creerOuPromouvoirAdmin(prismaAdmin, { email: 'r@test.local', motDePasse: 'premier-mdp-ok' });
    const avant = await prismaAdmin.utilisateur.findUnique({ where: { email: 'r@test.local' } });
    const r = await creerOuPromouvoirAdmin(prismaAdmin, { email: 'r@test.local', motDePasse: 'second-mdp-ok', reinitialiserMdp: true });
    expect(r.action).toBe('mdp_reinitialise');
    const apres = await prismaAdmin.utilisateur.findUnique({ where: { email: 'r@test.local' } });
    expect(apres.mot_de_passe_hash).not.toBe(avant.mot_de_passe_hash);
    expect(await bcrypt.compare('second-mdp-ok', apres.mot_de_passe_hash)).toBe(true);
  });

  test('refuse un mot de passe de moins de 8 caractères', async () => {
    await expect(
      creerOuPromouvoirAdmin(prismaAdmin, { email: 'a@test.local', nom: 'A', motDePasse: 'court' }),
    ).rejects.toThrow(/8 caractères/);
  });
});
