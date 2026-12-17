// Tâches périodiques du serveur. Chaque heure : statuts d'abonnement, expiration des commandes et purge des
// notifications, chacune sous son verrou. Chaque minute : envoi des notifications (bail par ligne, sans verrou global).
const { expirerCommandes } = require('./expirationCommandes');
const { envoyerNotifications, purgerNotifications, purgerEchecsConnexion } = require('./notifications/envoi');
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

async function tachePurgeNotifications() {
  const { resultat } = await executerSousVerrou('purge_notifications', () => purgerNotifications());
  if (resultat && resultat.supprimees > 0) {
    console.log(`Purge des notifications : ${resultat.supprimees} supprimée(s)`);
  }
  await executerSousVerrou('purge_echecs_connexion', () => purgerEchecsConnexion());
}

async function tacheEnvoiNotifications() {
  const { envoyees, reessais, echecs } = await envoyerNotifications();
  if (envoyees + reessais + echecs > 0) {
    console.log(`Notifications : ${envoyees} envoyée(s), ${reessais} à réessayer, ${echecs} en échec`);
  }
}

// Exécute les tâches l'une après l'autre ; un passage n'en chevauche jamais un autre du même minuteur.
function creerPassage(taches, suivis) {
  let enCours = false;
  async function passage() {
    if (enCours) return;
    enCours = true;
    try {
      for (const tache of taches) {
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
  // Chaque passage est suivi tant qu'il tourne, pour que l'arrêt puisse l'attendre.
  return function passageSuivi() {
    const promesse = passage().finally(() => suivis.delete(promesse));
    suivis.add(promesse);
    return promesse;
  };
}

// Lance les tâches une fois puis à chaque intervalle ; renvoie la fonction d'arrêt (stoppe les minuteries et attend
// la fin du passage en cours).
function demarrerTaches({ intervalleMs = 3_600_000, intervalleEnvoiMs = 60_000 } = {}) {
  const suivis = new Set();
  const minuteries = [
    [creerPassage([tacheStatuts, tacheExpiration, tachePurgeNotifications], suivis), intervalleMs],
    [creerPassage([tacheEnvoiNotifications], suivis), intervalleEnvoiMs],
  ].map(([passage, intervalle]) => {
    passage();
    const minuterie = setInterval(passage, intervalle);
    minuterie.unref();
    return minuterie;
  });
  return async function arreter() {
    minuteries.forEach(clearInterval);
    await Promise.allSettled([...suivis]);
  };
}

module.exports = { demarrerTaches };
