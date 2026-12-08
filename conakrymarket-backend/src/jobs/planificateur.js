// Tâches périodiques du serveur. Le plan 4 y ajoutera le recalcul des statuts d'abonnement.
const { expirerCommandes } = require('./expirationCommandes');

// Lance les tâches une fois puis à chaque intervalle ; renvoie la fonction d'arrêt.
function demarrerTaches({ intervalleMs = 3_600_000 } = {}) {
  let enCours = false;
  async function passage() {
    if (enCours) return;
    enCours = true;
    try {
      const { expirees, ignorees } = await expirerCommandes();
      if (expirees > 0 || ignorees > 0) console.log(`Expiration des commandes : ${expirees} annulée(s), ${ignorees} ignorée(s)`);
    } catch (err) {
      console.error('Échec du passage des tâches planifiées :', err);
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
