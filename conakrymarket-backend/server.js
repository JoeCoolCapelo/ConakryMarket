require('dotenv').config();
const config = require('./src/core/config');
const { createApp } = require('./src/app');
const { demarrerTaches } = require('./src/jobs/planificateur');

createApp().listen(config.port, () => {
  console.log(`Serveur démarré sur le port ${config.port}`);
});

if (config.tachesActives) demarrerTaches();
