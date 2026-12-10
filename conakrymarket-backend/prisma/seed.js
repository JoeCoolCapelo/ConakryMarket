// Seed : formules, réglages plateforme, admin si défini (ADMIN_EMAIL / ADMIN_PASSWORD) et boutiques de démo
// (DEMO_PASSWORD ; en production uniquement avec SEED_DEMO=true).
// Le seed ne réinitialise jamais le mot de passe d'un utilisateur existant.
const { appliquerDefauts } = require('../src/modules/reglages/defaults');
const { creerOuPromouvoirAdmin } = require('../scripts/lib/creerAdmin');
const { creerDemo } = require('./demo/creerDemo');

const MIN_MDP_DEMO = 8;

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
  // Seul un NODE_ENV explicite « development » ou « test » est hors production (comme config.js, où l'absence
  // de NODE_ENV vaut production) : sinon la démo exige SEED_DEMO=true.
  const horsProduction = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
  if (env.SEED_DEMO === 'true' || horsProduction) {
    if (env.DEMO_PASSWORD && env.DEMO_PASSWORD.length >= MIN_MDP_DEMO) {
      const r = await creerDemo(prisma, { motDePasse: env.DEMO_PASSWORD });
      console.log(`Démo : ${r.boutiques} boutiques, ${r.produits} produits, ${r.commandes} commandes, ${r.avis} avis.`);
    } else {
      console.log('Démo ignorée : DEMO_PASSWORD absent');
    }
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
