// TODO Task 3 : remplacer par l'import de prismaAdmin depuis src/core/db/admin.
const { PrismaClient } = require('@prisma/client');

const prismaAdmin = new PrismaClient();

afterAll(async () => {
  await prismaAdmin.$disconnect();
});

test('RLS activée sur toutes les tables tenant', async () => {
  const rows = await prismaAdmin.$queryRaw`SELECT relname FROM pg_class WHERE relrowsecurity AND relkind='r'`;
  expect(rows.map(r => r.relname).sort()).toEqual(['avis','boutiques','categories','clients_boutique',
    'commande_articles','commande_historique','commandes','moyens_paiement','produits']);
});

test('le rôle app_user ne contourne pas la RLS', async () => {
  const [r] = await prismaAdmin.$queryRaw`SELECT rolbypassrls FROM pg_roles WHERE rolname='app_user'`;
  expect(r.rolbypassrls).toBe(false);
});
