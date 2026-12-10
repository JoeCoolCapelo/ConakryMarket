// Vérifie le découpage du bundle construit (dist/) : à lancer après `npm run build`.
//  - le chunk d'entrée reste sous 250 kB (non compressé) ;
//  - ni l'entrée ni VitrineLayout n'importent (statiquement) le chunk framer-motion ;
//  - ni l'entrée ni VitrineLayout n'importent (statiquement) un chunk contenant Three.js (repéré par
//    la chaîne « WebGLRenderer », présente dans les messages de Three même minifié) ;
//  - la page d'accueil (chunk Home) non plus : la 3D y est chargée à la demande (React.lazy), après le titre.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(racine, 'dist');
const assets = join(dist, 'assets');
const LIMITE_ENTREE = 250 * 1000;

const echecs = [];
const lire = (fichier) => readFileSync(join(assets, fichier), 'utf8');

// Imports statiques d'un chunk (les import() dynamiques ne comptent pas : ils sont chargés à la demande).
const importsStatiques = (fichier) => {
  const src = lire(fichier);
  const trouves = new Set();
  for (const m of src.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) trouves.add(m[1]);
  return [...trouves];
};

const fermeture = (fichier, vus = new Set()) => {
  if (vus.has(fichier)) return vus;
  vus.add(fichier);
  for (const dep of importsStatiques(fichier)) fermeture(dep, vus);
  return vus;
};

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const entrees = [...html.matchAll(/<script[^>]+type="module"[^>]+src="\/assets\/([^"]+\.js)"/g)].map((m) => m[1]);
if (entrees.length === 0) echecs.push('index.html ne référence aucun script JS d\'entrée');

for (const fichier of entrees) {
  const taille = statSync(join(assets, fichier)).size;
  if (taille > LIMITE_ENTREE) {
    echecs.push(`Entrée ${fichier} : ${(taille / 1000).toFixed(1)} kB > 250 kB`);
  }
}

const fichiersJs = readdirSync(assets).filter((f) => f.endsWith('.js'));
const framer = fichiersJs.filter((f) => f.startsWith('framer-motion-'));
if (framer.length === 0) echecs.push('Chunk framer-motion introuvable (manualChunks) : vérification impossible');

const vitrine = fichiersJs.filter((f) => f.startsWith('VitrineLayout-'));
const aVerifier = [...entrees, ...vitrine];
if (vitrine.length === 0) {
  // VitrineLayout est dans l'entrée tant qu'il est importé statiquement : alors l'entrée fait foi.
  console.log('VitrineLayout est inclus dans le chunk d\'entrée.');
}
const chunksThree = fichiersJs.filter((f) => lire(f).includes('WebGLRenderer'));
if (chunksThree.length === 0) {
  // Three est une dépendance de la page d'accueil : son absence signale un repérage cassé (minification).
  echecs.push('Chunk Three.js introuvable (chaîne « WebGLRenderer » absente) : vérification impossible');
} else {
  const tailles = chunksThree.map((f) => `${f} (${(statSync(join(assets, f)).size / 1000).toFixed(1)} kB)`);
  console.log(`Chunk(s) Three.js : ${tailles.join(', ')}`);
}

const accueil = fichiersJs.filter((f) => f.startsWith('Home-'));
if (accueil.length === 0) echecs.push('Chunk Home introuvable : vérification du chargement de la 3D impossible');
for (const fichier of accueil) {
  for (const dep of fermeture(fichier)) {
    if (chunksThree.includes(dep)) {
      echecs.push(dep === fichier ? `${fichier} contient Three.js` : `${fichier} importe Three.js (${dep})`);
    }
  }
}

for (const fichier of aVerifier) {
  for (const dep of fermeture(fichier)) {
    if (framer.includes(dep)) echecs.push(`${fichier} importe framer-motion (${dep})`);
    if (chunksThree.includes(dep)) {
      echecs.push(dep === fichier ? `${fichier} contient Three.js` : `${fichier} importe Three.js (${dep})`);
    }
  }
}

if (echecs.length > 0) {
  console.error('verifier:bundle : ÉCHEC');
  for (const e of echecs) console.error(` - ${e}`);
  process.exit(1);
}
console.log('verifier:bundle : OK');
