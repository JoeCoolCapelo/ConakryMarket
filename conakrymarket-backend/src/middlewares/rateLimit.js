const rateLimit = require('express-rate-limit');
const config = require('../core/config');

// IPv6 : on regroupe par préfixe /64 (une machine reçoit un /64 entier, sinon le quota serait contournable).
// express-rate-limit 7.5.1 n'expose pas ipKeyGenerator : équivalent local minimal.
function ipSure(ip) {
  if (!ip || !ip.includes(':')) return ip || 'inconnue';
  const mappee = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mappee) return mappee[1];
  const [tete, queue = ''] = ip.split('::');
  const debut = tete ? tete.split(':') : [];
  const fin = queue ? queue.split(':') : [];
  const groupes = ip.includes('::') ? [...debut, ...Array(Math.max(0, 8 - debut.length - fin.length)).fill('0'), ...fin] : debut;
  return `${groupes.slice(0, 4).map((g) => g.toLowerCase()).join(':')}::/64`;
}

// Clé par IP et par boutique : un client ne bloque pas les autres boutiques.
const cleIpSlug = (req) => `${ipSure(req.ip)}|${req.params.slug}`;

function creerLimiteur(windowMs, limit, keyGenerator) {
  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ status: 'fail', code: 'TROP_DE_REQUETES', message: 'Trop de tentatives, réessayez plus tard.' }),
  });
}

// Fabriques : chaque app (createApp) instancie ses propres compteurs en mémoire.
const creerLimiteurConnexion = () => creerLimiteur(config.rateLimit.loginWindowMs, config.rateLimit.loginMax);
const creerLimiteurInscription = () => creerLimiteur(config.rateLimit.registerWindowMs, config.rateLimit.registerMax);
// À monter au niveau de la route (req.params.slug doit être renseigné).
const creerLimiteurCommande = () => creerLimiteur(config.rateLimit.commandeWindowMs, config.rateLimit.commandeMax, cleIpSlug);
const creerLimiteurAvis = () => creerLimiteur(config.rateLimit.avisWindowMs, config.rateLimit.avisMax, cleIpSlug);

// Lectures de la vitrine : une limite par IP (toutes boutiques confondues), indépendante des limiteurs d'écriture.
const creerLimiteurLectureVitrine = () =>
  creerLimiteur(config.rateLimit.vitrineWindowMs, config.rateLimit.vitrineMax, (req) => ipSure(req.ip));

const limiteurConnexion = creerLimiteurConnexion();
const limiteurInscription = creerLimiteurInscription();

module.exports = { limiteurConnexion, limiteurInscription, creerLimiteurConnexion, creerLimiteurInscription, creerLimiteurCommande, creerLimiteurAvis, creerLimiteurLectureVitrine };
