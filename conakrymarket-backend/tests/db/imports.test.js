// Garde-fou : prismaAdmin (core/db/admin) et le client brut (core/db/client) ne sont
// importables que depuis les zones autorisées (Global Constraints).
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..', '..');
const SRC = path.join(RACINE, 'src');

// Chemins relatifs à la racine du backend, séparateurs « / ».
const ADMIN_AUTORISES = [
  /^src\/modules\/(admin|auth|public|reglages)\//,
  /^src\/jobs\//,
  /^src\/middlewares\/(resolveBoutique|gardeAbonnement)\.js$/,
  /^src\/core\/db\//,
];
const CLIENT_AUTORISES = [/^src\/core\/db\//];

function fichiersJs(dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) return fichiersJs(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

const CIBLE_ADMIN = path.join(SRC, 'core', 'db', 'admin.js');
const CIBLE_CLIENT = path.join(SRC, 'core', 'db', 'client.js');

// Résout les spécificateurs relatifs de require()/import pour détecter aussi
// les imports du type require('../db/client').
function cibles(abs, contenu) {
  const specs = [...contenu.matchAll(/(?:require\(\s*|from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
  return specs.filter((s) => s.startsWith('.')).map((s) => {
    const base = path.resolve(path.dirname(abs), s);
    return base.endsWith('.js') ? base : `${base}.js`;
  });
}

const fichiers = fichiersJs(SRC).map((abs) => {
  const contenu = fs.readFileSync(abs, 'utf8');
  const resolus = cibles(abs, contenu);
  return {
    rel: path.relative(RACINE, abs).split(path.sep).join('/'),
    admin: /core\/db\/admin/.test(contenu) || resolus.includes(CIBLE_ADMIN),
    client: /core\/db\/client/.test(contenu) || resolus.includes(CIBLE_CLIENT),
  };
});

test('src/ contient des fichiers à vérifier', () => {
  expect(fichiers.some((f) => f.rel === 'src/core/db/admin.js')).toBe(true);
});

test("prismaAdmin n'est importé que depuis les zones autorisées", () => {
  for (const f of fichiers) {
    if (!f.admin) continue;
    if (!ADMIN_AUTORISES.some((r) => r.test(f.rel))) {
      throw new Error(`Import interdit de prismaAdmin dans ${f.rel}`);
    }
  }
});

test("core/db/client n'est importé que depuis src/core/db/", () => {
  for (const f of fichiers) {
    if (!f.client) continue;
    if (!CLIENT_AUTORISES.some((r) => r.test(f.rel))) {
      throw new Error(`Import interdit de prismaAdmin dans ${f.rel}`);
    }
  }
});
