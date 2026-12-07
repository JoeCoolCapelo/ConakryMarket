// Helpers base de test : remise à zéro (TRUNCATE) et données plateforme par défaut.
const { prismaAdmin } = require('../../src/core/db/admin');

const FORMULES = [
  { nom: 'Starter', prix_mensuel: 50000n, prix_annuel: 500000n, max_produits: 30, ordre: 1 },
  { nom: 'Pro', prix_mensuel: 150000n, prix_annuel: 1500000n, max_produits: null, retirer_mention: true, ordre: 2 },
];

const REGLAGES = {
  duree_essai_jours: 14,
  seuil_alerte_jours: 7,
  numero_orange_money_plateforme: '',
};

async function ensureDefaults() {
  for (const f of FORMULES) {
    await prismaAdmin.formule.upsert({ where: { nom: f.nom }, create: f, update: {} });
  }
  for (const [cle, valeur] of Object.entries(REGLAGES)) {
    await prismaAdmin.reglagePlateforme.upsert({ where: { cle }, create: { cle, valeur }, update: {} });
  }
}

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
