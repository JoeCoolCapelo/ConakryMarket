// Applique les migrations en attente (schéma + RLS) sur la base de test avant la suite Jest.
// `migrate deploy` est idempotent et non destructif ; l'état propre entre tests
// est assuré par resetDb() (TRUNCATE) côté tests. Utilise l'environnement de .env.test.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const dotenv = require('dotenv');

module.exports = async () => {
  const racine = path.join(__dirname, '..');
  const envTest = dotenv.parse(fs.readFileSync(path.join(racine, '.env.test')));
  execSync('npx prisma migrate deploy', {
    cwd: racine,
    env: { ...process.env, ...envTest },
    stdio: 'inherit',
  });
};
