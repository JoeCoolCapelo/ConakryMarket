const { prismaAdmin } = require('../../src/core/db/admin');
const { executerSousVerrou } = require('../../src/jobs/verrou');
const { resetDb, disconnect } = require('../helpers/db');

beforeEach(resetDb);
afterAll(disconnect);

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

test('deux appels simultanés : un seul exécute la fonction', async () => {
  const fn = jest.fn(async () => { await attendre(150); return 'ok'; });
  const [a, b] = await Promise.all([executerSousVerrou('x', fn), executerSousVerrou('x', fn)]);
  expect(fn).toHaveBeenCalledTimes(1);
  expect([a.execute, b.execute].sort()).toEqual([false, true]);
  const gagnant = a.execute ? a : b;
  expect(gagnant.resultat).toBe('ok');
});

test('après la fin, un nouvel appel s\'exécute', async () => {
  await expect(executerSousVerrou('x', async () => 1)).resolves.toEqual({ execute: true, resultat: 1 });
  await expect(executerSousVerrou('x', async () => 2)).resolves.toEqual({ execute: true, resultat: 2 });
});

test('une erreur est relancée et le verrou libéré', async () => {
  await expect(executerSousVerrou('x', async () => { throw new Error('boum'); })).rejects.toThrow('boum');
  await expect(executerSousVerrou('x', async () => 'suite')).resolves.toEqual({ execute: true, resultat: 'suite' });
});

test('un bail expiré est repris, un bail valide est respecté', async () => {
  await prismaAdmin.$executeRaw`INSERT INTO verrous_taches (nom, expire_le) VALUES ('x', now() - interval '1 minute')`;
  await expect(executerSousVerrou('x', async () => 1)).resolves.toEqual({ execute: true, resultat: 1 });
  await prismaAdmin.$executeRaw`UPDATE verrous_taches SET expire_le = now() + interval '1 hour' WHERE nom = 'x'`;
  const fn = jest.fn();
  await expect(executerSousVerrou('x', fn)).resolves.toEqual({ execute: false });
  expect(fn).not.toHaveBeenCalled();
});

test('des verrous de noms différents sont indépendants', async () => {
  const [a, b] = await Promise.all([
    executerSousVerrou('a', async () => { await attendre(100); return 1; }),
    executerSousVerrou('b', async () => { await attendre(100); return 2; }),
  ]);
  expect(a.execute && b.execute).toBe(true);
});

test("la libération de A ne libère pas le bail repris par B", async () => {
  const lire = async () => (await prismaAdmin.$queryRaw`SELECT expire_le > now() AS actif FROM verrous_taches WHERE nom = 'x'`)[0].actif;
  await executerSousVerrou('x', async () => {
    // Le bail de A expire, B le reprend (nouvelle échéance dans une heure).
    await prismaAdmin.$executeRaw`UPDATE verrous_taches SET expire_le = now() + interval '1 hour' WHERE nom = 'x'`;
  });
  expect(await lire()).toBe(true);
});

test("une erreur de libération ne masque pas le résultat de fn", async () => {
  const erreur = jest.spyOn(console, 'error').mockImplementation(() => {});
  const original = prismaAdmin.$executeRaw;
  prismaAdmin.$executeRaw = jest.fn().mockRejectedValue(new Error('base coupée'));
  try {
    await expect(executerSousVerrou('x', async () => 'ok')).resolves.toEqual({ execute: true, resultat: 'ok' });
    expect(erreur).toHaveBeenCalled();
  } finally {
    prismaAdmin.$executeRaw = original;
    erreur.mockRestore();
  }
});
