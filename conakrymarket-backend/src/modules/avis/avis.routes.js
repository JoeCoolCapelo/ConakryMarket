const express = require('express');
const { validate } = require('../../middlewares/validate');
const { idParams, listeQuery, masqueBody } = require('./avis.validation');
const controller = require('./avis.controller');

// Monté sur /api/marchand/avis : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesAvis() {
  const router = express.Router();
  router.get('/', validate({ query: listeQuery }), controller.lister);
  router.patch('/:id', validate({ params: idParams, body: masqueBody }), controller.modifierMasque);
  return router;
}

module.exports = { creerRoutesAvis };
