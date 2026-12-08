// Verrou de tâche par bail (ligne de verrous_taches) : aucune connexion n'est gardée pendant la tâche,
// donc compatible avec le pooler en mode transaction. Une seule instance exécute la tâche à la fois.
const { prismaAdmin } = require('../core/db/admin');

const BAIL_MS = 900_000;

// Renvoie l'échéance du bail obtenu (texte, précision microseconde) ou null si le verrou est pris.
async function acquerir(nom, bailMs) {
  const lignes = await prismaAdmin.$queryRaw`
    INSERT INTO verrous_taches (nom, expire_le)
    VALUES (${nom}, now() + (${bailMs}::bigint * interval '1 millisecond'))
    ON CONFLICT (nom) DO UPDATE SET expire_le = EXCLUDED.expire_le
    WHERE verrous_taches.expire_le < now()
    RETURNING expire_le::text AS expire_le`;
  return lignes.length > 0 ? lignes[0].expire_le : null;
}

// Ne libère que le bail acquis : si un autre l'a repris après expiration, son bail est intact.
async function liberer(nom, expireAcquis) {
  await prismaAdmin.$executeRaw`
    UPDATE verrous_taches SET expire_le = now()
    WHERE nom = ${nom} AND expire_le = ${expireAcquis}::timestamptz`;
}

async function executerSousVerrou(nom, fn, { bailMs = BAIL_MS } = {}) {
  const expireAcquis = await acquerir(nom, bailMs);
  if (expireAcquis === null) return { execute: false };
  try {
    return { execute: true, resultat: await fn() };
  } finally {
    // Une erreur de libération ne doit pas masquer le résultat ou l'erreur de fn.
    await liberer(nom, expireAcquis).catch((err) => console.error(`Libération du verrou ${nom} impossible :`, err));
  }
}

module.exports = { executerSousVerrou, BAIL_MS };
