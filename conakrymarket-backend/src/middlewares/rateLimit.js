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

const limiteurConnexion = creerLimiteur(config.rateLimit.loginWindowMs, config.rateLimit.loginMax);
const limiteurInscription = creerLimiteur(config.rateLimit.registerWindowMs, config.rateLimit.registerMax);

module.exports = { limiteurConnexion, limiteurInscription };
