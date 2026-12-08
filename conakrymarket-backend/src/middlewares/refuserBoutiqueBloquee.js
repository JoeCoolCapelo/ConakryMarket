// Refuse l'accès d'une boutique bloquée par l'admin. À placer après resolveBoutiqueFromUser.
// Pour les routes ouvertes aux boutiques suspendues (abonnement) : gardeAbonnement n'y passe pas.
const { AppError } = require('../core/errors');

function refuserBoutiqueBloquee(req, res, next) {
  if (req.boutique.bloquee_par_admin) {
    return next(new AppError('Votre boutique a été bloquée. Contactez le support.', 403, 'BOUTIQUE_BLOQUEE'));
  }
  return next();
}

module.exports = { refuserBoutiqueBloquee };
