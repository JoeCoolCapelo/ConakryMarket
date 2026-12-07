// Réglages plateforme (globaux, hors données boutique) avec cache mémoire de 60 s.
const { prismaAdmin } = require('../../core/db/admin');

const TTL_MS = 60 * 1000;
const cache = new Map(); // cle -> { valeur, expire }

async function lireReglage(cle) {
  const entree = cache.get(cle);
  if (entree && entree.expire > Date.now()) return entree.valeur;
  const ligne = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle } });
  const valeur = ligne ? ligne.valeur : undefined;
  cache.set(cle, { valeur, expire: Date.now() + TTL_MS });
  return valeur;
}

function viderCacheReglages() {
  cache.clear();
}

module.exports = { lireReglage, viderCacheReglages };
