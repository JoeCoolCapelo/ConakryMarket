// Remet la base de test à zéro et applique toutes les migrations (schéma + RLS)
// avant la suite Jest. Utilise l'environnement de .env.test.
const path = require('path');
const { execSync } = require('child_process');
const dotenv = require('dotenv');

module.exports = async () => {
  const racine = path.join(__dirname, '..');
  const envTest = dotenv.parse(require('fs').readFileSync(path.join(racine, '.env.test')));
  execSync('npx prisma migrate reset --force --skip-seed', {
    cwd: racine,
    env: { ...process.env, ...envTest },
    stdio: 'pipe',
  });
};
