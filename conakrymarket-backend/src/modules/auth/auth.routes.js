const express = require('express');
const { validate } = require('../../middlewares/validate');
const { protect } = require('../../middlewares/auth');
const { creerLimiteurConnexion, creerLimiteurInscription } = require('../../middlewares/rateLimit');
const schemas = require('./auth.validation');
const controller = require('./auth.controller');

// Appelée une fois par createApp : limiteurs (compteurs en mémoire) propres à l'app.
function creerRoutesAuth() {
  const router = express.Router();
  router.post('/inscription', creerLimiteurInscription(), validate({ body: schemas.inscription }), controller.inscription);
  router.post('/connexion', creerLimiteurConnexion(), validate({ body: schemas.connexion }), controller.connexion);
  router.get('/moi', protect, controller.moi);
  router.patch('/moi', protect, validate({ body: schemas.modifierProfil }), controller.modifierProfil);
  router.post('/mot-de-passe', protect, creerLimiteurConnexion(), validate({ body: schemas.changerMotDePasse }), controller.changerMotDePasse);
  return router;
}

module.exports = { creerRoutesAuth };
