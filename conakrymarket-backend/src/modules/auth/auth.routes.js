const express = require('express');
const { validate } = require('../../middlewares/validate');
const { protect, authorize } = require('../../middlewares/auth');
const { creerLimiteurConnexion, creerLimiteurConnexionParCompte, creerLimiteurInscription } = require('../../middlewares/rateLimit');
const schemas = require('./auth.validation');
const controller = require('./auth.controller');

// Appelée une fois par createApp : limiteurs (compteurs en mémoire) propres à l'app.
function creerRoutesAuth() {
  const router = express.Router();
  router.post('/inscription', creerLimiteurInscription(), validate({ body: schemas.inscription }), controller.inscription);
  router.post('/connexion', creerLimiteurConnexion(), creerLimiteurConnexionParCompte(), validate({ body: schemas.connexion }), controller.connexion);
  router.get('/moi', protect, controller.moi);
  router.patch('/moi', protect, validate({ body: schemas.modifierProfil }), controller.modifierProfil);
  router.post('/mot-de-passe', protect, creerLimiteurConnexion(), validate({ body: schemas.changerMotDePasse }), controller.changerMotDePasse);
  router.post('/mot-de-passe-oublie', creerLimiteurInscription(), validate({ body: schemas.motDePasseOublie }), controller.motDePasseOublie);
  // Double authentification (admin) : étapes de connexion par jeton temporaire, puis gestion depuis le profil.
  router.post('/2fa/preparer', creerLimiteurConnexion(), validate({ body: schemas.jeton2fa }), controller.preparer2fa);
  router.post('/2fa/activer', creerLimiteurConnexion(), validate({ body: schemas.codeAvecJeton2fa }), controller.activer2fa);
  router.post('/2fa/verifier', creerLimiteurConnexion(), validate({ body: schemas.codeAvecJeton2fa }), controller.verifier2fa);
  router.post('/2fa/codes-secours', protect, authorize('admin'), creerLimiteurConnexion(), validate({ body: schemas.code2fa }), controller.codesSecours2fa);
  router.post('/2fa/desactiver', protect, authorize('admin'), creerLimiteurConnexion(), validate({ body: schemas.desactiver2fa }), controller.desactiver2fa);
  router.post('/confirmer-email', creerLimiteurInscription(), validate({ body: schemas.confirmerEmail }), controller.confirmerEmail);
  router.post('/renvoyer-confirmation', protect, controller.renvoyerConfirmation);
  router.post('/reinitialiser-mot-de-passe', creerLimiteurInscription(), validate({ body: schemas.reinitialiserMotDePasse }), controller.reinitialiserMotDePasse);
  return router;
}

module.exports = { creerRoutesAuth };
