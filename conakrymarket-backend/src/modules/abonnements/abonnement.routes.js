const express = require('express');
const { validate } = require('../../middlewares/validate');
const { creerDemandeBody } = require('./abonnement.validation');
const controller = require('./abonnement.controller');

// Monté sur /api/marchand/abonnement : req.boutique est déjà résolue ; accessible aux boutiques suspendues.
function creerRoutesAbonnement() {
  const router = express.Router();
  router.get('/', controller.lire);
  router.post('/demandes', validate({ body: creerDemandeBody }), controller.creerDemande);
  return router;
}

module.exports = { creerRoutesAbonnement };
