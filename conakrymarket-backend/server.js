require('dotenv').config();
const config = require('./src/core/config');
const { createApp } = require('./src/app');
const { demarrerTaches } = require('./src/jobs/planificateur');
const { prismaAdmin } = require('./src/core/db/admin');

const serveur = createApp().listen(config.port, () => {
  console.log(`Serveur démarré sur le port ${config.port}`);
});

const arreterTaches = config.tachesActives ? demarrerTaches() : () => {};

// Arrêt propre : plus de tâches, plus de connexions entrantes, puis fermeture de la base.
let arretEnCours = false;
function arreter(signal) {
  if (arretEnCours) return;
  arretEnCours = true;
  console.log(`${signal} reçu, arrêt du serveur`);
  const forcer = setTimeout(() => process.exit(1), 10_000);
  forcer.unref();
  arreterTaches();
  serveur.close(async () => {
    try {
      await prismaAdmin.$disconnect();
      process.exit(0);
    } catch (err) {
      console.error("Échec de l'arrêt propre :", err);
      process.exit(1);
    }
  });
}
process.on('SIGTERM', () => arreter('SIGTERM'));
process.on('SIGINT', () => arreter('SIGINT'));
