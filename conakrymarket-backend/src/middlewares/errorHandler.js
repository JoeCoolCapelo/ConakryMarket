const config = require('../core/config');
const { AppError } = require('../core/errors');

function reponse(res, statusCode, code, message, extra = {}) {
  return res.status(statusCode).json({
    status: statusCode >= 500 ? 'error' : 'fail',
    code,
    message,
    ...extra,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  // Une réponse d'erreur n'est jamais mise en cache (une route publique a pu poser un Cache-Control avant l'erreur).
  res.set('Cache-Control', 'no-store');
  if (err instanceof AppError) {
    // Erreur de validation métier portant [{ champ, message }] : même forme que les erreurs zod.
    if (err.code === 'VALIDATION' && Array.isArray(err.details)) {
      return reponse(res, err.statusCode, err.code, err.message, { erreurs: err.details });
    }
    return reponse(res, err.statusCode, err.code, err.message, err.details !== undefined ? { details: err.details } : {});
  }
  if (err && err.code === 'P2002') return reponse(res, 409, 'CONFLIT', 'Cette valeur existe déjà.');
  if (err && err.code === 'P2025') return reponse(res, 404, 'INTROUVABLE', 'Ressource introuvable.');
  if (err && err.type === 'entity.too.large') return reponse(res, 413, 'CORPS_TROP_GROS', 'Corps de la requête trop volumineux.');
  if (err && err.type === 'entity.parse.failed') return reponse(res, 400, 'JSON_INVALIDE', 'JSON invalide.');

  if (config.env !== 'test') console.error(err);
  const extra = config.env === 'development' && err && err.stack ? { stack: err.stack } : {};
  return reponse(res, 500, 'ERREUR_SERVEUR', 'Une erreur interne est survenue.', extra);
}

module.exports = { errorHandler };
