// Usage : node scripts/verifierFormules.js
// Liste les formules dont lower(nom) est en double (base désignée par DATABASE_URL) et sort avec le code 1 s'il y en a.
// À lancer avant d'appliquer l'index unique formules_nom_lower_key sur une base existante.
const SQL = `
  SELECT lower(nom) AS nom_normalise, array_agg(nom ORDER BY nom) AS noms, count(*) AS total
  FROM formules
  GROUP BY lower(nom)
  HAVING count(*) > 1
  ORDER BY lower(nom)`;

// requete et ecrire sont injectables pour les tests ; par défaut : le client de la base configurée.
async function verifierFormules({ requete, ecrire = console.log } = {}) {
  const doublons = await requete(SQL);
  if (doublons.length === 0) {
    ecrire('Aucun doublon de nom de formule : l\'index formules_nom_lower_key peut être appliqué.');
    return 0;
  }
  ecrire('Formules en double (insensible à la casse) :');
  for (const d of doublons) ecrire(`- ${d.noms.join(' / ')} (${Number(d.total)} formules)`);
  return 1;
}

async function main() {
  require('dotenv').config();
  const { prismaAdmin } = require('../src/core/db/admin');
  try {
    process.exitCode = await verifierFormules({ requete: (sql) => prismaAdmin.$queryRawUnsafe(sql) });
  } finally {
    await prismaAdmin.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(2);
  });
}

module.exports = { verifierFormules };
