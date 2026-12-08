const express = require('express');
const { validate } = require('../../middlewares/validate');
const { idParams, listeQuery } = require('./client.validation');
const controller = require('./client.controller');

// Monté sur /api/marchand/clients : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesClients() {
  const router = express.Router();
  router.get('/', validate({ query: listeQuery }), controller.lister);
  router.get('/:id', validate({ params: idParams }), controller.lire);
  return router;
}

module.exports = { creerRoutesClients };
