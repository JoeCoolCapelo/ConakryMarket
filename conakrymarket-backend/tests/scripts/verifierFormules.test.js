const { prismaAdmin } = require('../../src/core/db/admin');
const { resetDb, disconnect } = require('../helpers/db');
const { verifierFormules } = require('../../scripts/verifierFormules');

beforeEach(resetDb);
afterAll(disconnect);

const sortie = () => {
  const lignes = [];
  return { lignes, ecrire: (m) => lignes.push(m) };
};

test('base sans doublon : code 0', async () => {
  const { lignes, ecrire } = sortie();
  const code = await verifierFormules({ requete: (sql) => prismaAdmin.$queryRawUnsafe(sql), ecrire });
  expect(code).toBe(0);
  expect(lignes.join('\n')).toMatch(/aucun doublon/i);
});

test('doublon simulé : code 1 et formules nommées', async () => {
  const requete = async () => [{ nom_normalise: 'starter', noms: ['Starter', 'STARTER'], total: 2n }];
  const { lignes, ecrire } = sortie();
  const code = await verifierFormules({ requete, ecrire });
  expect(code).toBe(1);
  expect(lignes.join('\n')).toContain('Starter');
  expect(lignes.join('\n')).toContain('STARTER');
});
