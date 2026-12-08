const express = require('express');
const { validate } = require('../../middlewares/validate');
const { majBoutiqueBody, slugBody, moyensPaiementBody } = require('./boutique.validation');
const controller = require('./boutique.controller');

// Monté sur /api/marchand/boutique : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesBoutique() {
  const router = express.Router();
  router.get('/', controller.lire);
  router.patch('/', validate({ body: majBoutiqueBody }), controller.modifier);
  router.patch('/slug', validate({ body: slugBody }), controller.changerSlug);
  router.put('/moyens-paiement', validate({ body: moyensPaiementBody }), controller.remplacerMoyensPaiement);
  return router;
}

module.exports = { creerRoutesBoutique };
