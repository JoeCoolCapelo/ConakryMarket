// Usage : ADMIN_PASSWORD=... node scripts/createAdmin.js --email <e> --nom <n>
// Le mot de passe est lu uniquement depuis ADMIN_PASSWORD (jamais en argument).
require('dotenv').config();
const { prismaAdmin } = require('../src/core/db/admin');
const { creerOuPromouvoirAdmin } = require('./lib/creerAdmin');

function arg(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg('email');
  const nom = arg('nom');
  if (!email) throw new Error('Usage : ADMIN_PASSWORD=... node scripts/createAdmin.js --email <email> --nom <nom>');
  const u = await creerOuPromouvoirAdmin(prismaAdmin, { email, nom, motDePasse: process.env.ADMIN_PASSWORD });
  console.log(`Administrateur prêt : ${u.email} (${u.id})`);
}

main()
  .catch((e) => {
    console.error(`Erreur : ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => prismaAdmin.$disconnect());
