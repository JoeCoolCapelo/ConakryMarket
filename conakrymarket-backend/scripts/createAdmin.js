// Usage : ADMIN_PASSWORD=... node scripts/createAdmin.js --email <e> --nom <n> [--reset-password]
//         node scripts/createAdmin.js --email <e> --desactiver-2fa   (téléphone et codes de secours perdus)
// Le mot de passe est lu uniquement depuis ADMIN_PASSWORD (jamais en argument, jamais affiché).
// Sans --reset-password, le mot de passe d'un utilisateur existant n'est pas modifié.
require('dotenv').config();
const { prismaAdmin } = require('../src/core/db/admin');
const { creerOuPromouvoirAdmin, desactiverDeuxFacteurs } = require('./lib/creerAdmin');

const MESSAGES = {
  cree: 'Administrateur créé',
  promu: 'Utilisateur existant promu administrateur (mot de passe inchangé)',
  deja_admin: 'Déjà administrateur (mot de passe inchangé)',
  mdp_reinitialise: 'Administrateur mis à jour : mot de passe réinitialisé',
};

function arg(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg('email');
  if (!email) {
    throw new Error('Usage : ADMIN_PASSWORD=... node scripts/createAdmin.js --email <email> --nom <nom> [--reset-password]');
  }
  if (process.argv.includes('--desactiver-2fa')) {
    const a = await desactiverDeuxFacteurs(prismaAdmin, { email });
    console.log(`Double authentification désactivée : ${a.email} devra la réactiver à sa prochaine connexion.`);
    return;
  }
  const u = await creerOuPromouvoirAdmin(prismaAdmin, {
    email,
    nom: arg('nom'),
    motDePasse: process.env.ADMIN_PASSWORD,
    reinitialiserMdp: process.argv.includes('--reset-password'),
  });
  console.log(`${MESSAGES[u.action]} : ${u.email} (${u.id})`);
}

main()
  .catch((e) => {
    console.error(`Erreur : ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => prismaAdmin.$disconnect());
