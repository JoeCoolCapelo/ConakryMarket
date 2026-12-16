const express = require('express');
const { validate } = require('../../middlewares/validate');
const { creerPromoBody, majPromoBody, idParams } = require('./promotion.validation');
const controller = require('./promotion.controller');

// Monté sur /api/marchand/promotions : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesPromotions() {
  const router = express.Router();
  router.get('/', controller.lister);
  router.post('/', validate({ body: creerPromoBody }), controller.creer);
  router.patch('/:id', validate({ params: idParams, body: majPromoBody }), controller.modifier);
  router.post('/:id/arreter', validate({ params: idParams }), controller.arreter);
  router.delete('/:id', validate({ params: idParams }), controller.supprimer);
  return router;
}

module.exports = { creerRoutesPromotions };
