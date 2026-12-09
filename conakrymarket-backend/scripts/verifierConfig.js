// Usage : node scripts/verifierConfig.js
// Charge src/core/config avec l'environnement courant (et .env s'il existe) et liste les réglages
// présents ou absents, sans jamais afficher une valeur. Sort avec le code 1 si la configuration est invalide
// (en production : JWT_SECRET trop court, FRONTEND_URL manquante, BREVO_EXPEDITEUR_EMAIL manquante, etc.).
require('dotenv').config();

function lister(config, ecrire) {
  const ok = (valeur) => Boolean(valeur);
  const ligne = (nom, present, siAbsent) =>
    ecrire(`${nom} : ${present ? 'présente' : `absente → ${siAbsent}`}`);

  ecrire(`NODE_ENV : ${config.env}`);
  ligne('DATABASE_URL', ok(config.databaseUrl), 'base de données inaccessible');
  ligne('DIRECT_URL', ok(process.env.DIRECT_URL), 'migrations Prisma impossibles');
  ligne('JWT_SECRET', ok(config.jwtSecret), 'connexion impossible');
  ligne('FRONTEND_URL', ok(process.env.FRONTEND_URL), 'liens des emails vers localhost (refusé en production)');
  ligne('CORS_ORIGINS', config.corsOrigins.length > 0, 'aucune origine externe autorisée (suffisant si le backend sert le frontend)');
  ligne('BREVO_API_KEY', ok(config.brevo.apiKey), 'emails écrits dans les journaux');
  ligne('BREVO_EXPEDITEUR_EMAIL', ok(config.brevo.expediteurEmail), 'obligatoire dès que BREVO_API_KEY est défini');
  ligne('CLOUDINARY_CLOUD_NAME', ok(config.cloudinary.cloudName), 'téléversement d\'images indisponible (503)');
  ligne('CLOUDINARY_API_KEY', ok(config.cloudinary.apiKey), 'téléversement d\'images indisponible (503)');
  ligne('CLOUDINARY_API_SECRET', ok(config.cloudinary.apiSecret), 'téléversement d\'images indisponible (503)');
  ecrire(`TACHES_ACTIVES : ${config.tachesActives ? 'oui' : 'non → tâches planifiées (emails, expiration des commandes) arrêtées'}`);
  ecrire(`COMMANDE_EXPIRATION_HEURES : ${config.commandes.expirationHeures} (délai avant annulation d'une commande non confirmée)`);
}

function main() {
  let config;
  try {
    config = require('../src/core/config');
  } catch (err) {
    console.error(`Configuration invalide : ${err.message}`);
    return 1;
  }
  lister(config, console.log);
  console.log('Configuration valide.');
  return 0;
}

if (require.main === module) process.exitCode = main();

module.exports = { lister };
