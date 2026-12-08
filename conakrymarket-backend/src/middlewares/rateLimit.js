const rateLimit = require('express-rate-limit');
const config = require('../core/config');

function creerLimiteur(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ status: 'fail', code: 'TROP_DE_REQUETES', message: 'Trop de tentatives, réessayez plus tard.' }),
  });
}

// Fabriques : chaque app (createApp) instancie ses propres compteurs en mémoire.
const creerLimiteurConnexion = () => creerLimiteur(config.rateLimit.loginWindowMs, config.rateLimit.loginMax);
const creerLimiteurInscription = () => creerLimiteur(config.rateLimit.registerWindowMs, config.rateLimit.registerMax);
const creerLimiteurCommande = () => creerLimiteur(config.rateLimit.commandeWindowMs, config.rateLimit.commandeMax);

const limiteurConnexion = creerLimiteurConnexion();
const limiteurInscription = creerLimiteurInscription();

module.exports = { limiteurConnexion, limiteurInscription, creerLimiteurConnexion, creerLimiteurInscription, creerLimiteurCommande };
