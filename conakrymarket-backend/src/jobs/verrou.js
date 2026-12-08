// Verrou de tâche par bail (ligne de verrous_taches) : aucune connexion n'est gardée pendant la tâche,
// donc compatible avec le pooler en mode transaction. Une seule instance exécute la tâche à la fois.
const { prismaAdmin } = require('../core/db/admin');

const BAIL_MS = 900_000;

async function acquerir(nom, bailMs) {
  const lignes = await prismaAdmin.$queryRaw`
    INSERT INTO verrous_taches (nom, expire_le)
    VALUES (${nom}, now() + (${bailMs}::bigint * interval '1 millisecond'))
    ON CONFLICT (nom) DO UPDATE SET expire_le = EXCLUDED.expire_le
    WHERE verrous_taches.expire_le < now()
    RETURNING nom`;
  return lignes.length > 0;
}

async function liberer(nom) {
  await prismaAdmin.$executeRaw`UPDATE verrous_taches SET expire_le = now() WHERE nom = ${nom}`;
}

async function executerSousVerrou(nom, fn, { bailMs = BAIL_MS } = {}) {
  if (!(await acquerir(nom, bailMs))) return { execute: false };
  try {
    return { execute: true, resultat: await fn() };
  } finally {
    await liberer(nom);
  }
}

module.exports = { executerSousVerrou, BAIL_MS };
