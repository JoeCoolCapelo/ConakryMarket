// Helpers base de test : remise à zéro (TRUNCATE) et données plateforme par défaut.
const { prismaAdmin } = require('../../src/core/db/admin');
const { appliquerDefauts } = require('../../src/modules/reglages/defaults');

const ensureDefaults = () => appliquerDefauts(prismaAdmin);

async function resetDb() {
  const tables = await prismaAdmin.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length > 0) {
    const liste = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
    await prismaAdmin.$executeRawUnsafe(`TRUNCATE TABLE ${liste} RESTART IDENTITY CASCADE`);
  }
  await ensureDefaults();
}

async function disconnect() {
  await prismaAdmin.$disconnect();
}

module.exports = { resetDb, ensureDefaults, disconnect };
