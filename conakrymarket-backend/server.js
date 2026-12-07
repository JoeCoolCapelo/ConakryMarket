require('dotenv').config();
const config = require('./src/core/config');
const { createApp } = require('./src/app');

createApp().listen(config.port, () => {
  console.log(`Serveur démarré sur le port ${config.port}`);
});
