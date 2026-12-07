// Seed minimal : formules, réglages plateforme et, si défini, un admin (ADMIN_EMAIL / ADMIN_PASSWORD).
require('dotenv').config();
const { prismaAdmin } = require('../src/core/db/admin');
const { appliquerDefauts } = require('../src/modules/reglages/defaults');
const { creerOuPromouvoirAdmin } = require('../scripts/lib/creerAdmin');

async function main() {
  await appliquerDefauts(prismaAdmin);
  console.log('Formules et réglages par défaut appliqués.');
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NOM } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const u = await creerOuPromouvoirAdmin(prismaAdmin, { email: ADMIN_EMAIL, nom: ADMIN_NOM, motDePasse: ADMIN_PASSWORD });
    console.log(`Administrateur prêt : ${u.email}`);
  }
}

main()
  .catch((e) => {
    console.error(`Erreur : ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => prismaAdmin.$disconnect());
