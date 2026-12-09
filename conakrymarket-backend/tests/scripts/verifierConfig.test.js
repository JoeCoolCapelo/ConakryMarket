const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const script = path.join(__dirname, '..', '..', 'scripts', 'verifierConfig.js');
const SECRET = 'secret-de-test-tres-long-0123456789-abcdef';

// Environnement minimal, exécuté hors du dossier du backend pour qu'aucun .env local ne s'y mêle.
function lancer(env) {
  return spawnSync(process.execPath, [script], {
    cwd: os.tmpdir(),
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

const base = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://utilisateur:motdepasse-secret@hote:6543/postgres',
  JWT_SECRET: SECRET,
};

test('production sans FRONTEND_URL : code 1 et message explicite', () => {
  const r = lancer(base);
  expect(r.status).toBe(1);
  expect(r.stderr + r.stdout).toMatch(/FRONTEND_URL/);
});

test('production valide : code 0, présence/absence sans aucune valeur', () => {
  const r = lancer({
    ...base,
    FRONTEND_URL: 'https://boutique.exemple.com',
    CORS_ORIGINS: 'https://boutique.exemple.com',
    BREVO_API_KEY: 'cle-brevo-secrete',
    BREVO_EXPEDITEUR_EMAIL: 'no-reply@exemple.com',
  });
  expect(r.status).toBe(0);
  expect(r.stdout).toMatch(/BREVO_API_KEY : présente/);
  expect(r.stdout).toMatch(/CLOUDINARY_CLOUD_NAME : absente/);
  for (const valeur of [SECRET, 'motdepasse-secret', 'cle-brevo-secrete', 'boutique.exemple.com', 'no-reply@exemple.com']) {
    expect(r.stdout + r.stderr).not.toContain(valeur);
  }
});

test('JWT_SECRET trop court : code 1 sans afficher sa valeur', () => {
  const r = lancer({ ...base, JWT_SECRET: 'court', FRONTEND_URL: 'https://boutique.exemple.com' });
  expect(r.status).toBe(1);
  expect(r.stderr + r.stdout).toMatch(/JWT_SECRET/);
});
