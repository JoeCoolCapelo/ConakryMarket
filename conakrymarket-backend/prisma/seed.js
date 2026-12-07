// Seed minimal : formules, réglages plateforme et, si défini, un admin (ADMIN_EMAIL / ADMIN_PASSWORD).
// Le seed ne réinitialise jamais le mot de passe d'un utilisateur existant.
const { appliquerDefauts } = require('../src/modules/reglages/defaults');
const { creerOuPromouvoirAdmin } = require('../scripts/lib/creerAdmin');

async function executerSeed(prisma, env = process.env) {
  await appliquerDefauts(prisma);
  console.log('Formules et réglages par défaut appliqués.');
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const u = await creerOuPromouvoirAdmin(prisma, {
      email: env.ADMIN_EMAIL,
      nom: env.ADMIN_NOM,
      motDePasse: env.ADMIN_PASSWORD,
    });
    console.log(`Administrateur (${u.action}) : ${u.email}`);
  }
}

module.exports = { executerSeed };

if (require.main === module) {
  require('dotenv').config();
  const { prismaAdmin } = require('../src/core/db/admin');
  executerSeed(prismaAdmin)
    .catch((e) => {
      console.error(`Erreur : ${e.message}`);
      process.exitCode = 1;
    })
    .finally(() => prismaAdmin.$disconnect());
}
