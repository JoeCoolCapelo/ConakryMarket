// Tâches périodiques du serveur : recalcul des statuts d'abonnement, puis expiration des commandes.
const { expirerCommandes } = require('./expirationCommandes');
const { recalculerStatuts } = require('./statutsAbonnements');
const { executerSousVerrou } = require('./verrou');

async function tacheStatuts() {
  const { resultat } = await executerSousVerrou('statuts_abonnements', () => recalculerStatuts());
  if (resultat && resultat.transitions.length > 0) {
    console.log(`Statuts d'abonnement : ${resultat.transitions.length} transition(s)`);
  }
}

async function tacheExpiration() {
  const { resultat } = await executerSousVerrou('expiration_commandes', () => expirerCommandes());
  if (resultat && (resultat.expirees > 0 || resultat.ignorees > 0)) {
    console.log(`Expiration des commandes : ${resultat.expirees} annulée(s), ${resultat.ignorees} ignorée(s)`);
  }
}

// Lance les tâches une fois puis à chaque intervalle ; renvoie la fonction d'arrêt.
function demarrerTaches({ intervalleMs = 3_600_000 } = {}) {
  let enCours = false;
  async function passage() {
    if (enCours) return;
    enCours = true;
    try {
      for (const tache of [tacheStatuts, tacheExpiration]) {
        try {
          await tache();
        } catch (err) {
          console.error(`Échec de la tâche planifiée ${tache.name} :`, err);
        }
      }
    } finally {
      enCours = false;
    }
  }
  passage();
  const minuterie = setInterval(passage, intervalleMs);
  minuterie.unref();
  return () => clearInterval(minuterie);
}

module.exports = { demarrerTaches };
