const express = require('express');
const { validate } = require('../../middlewares/validate');
const { idParams, listeQuery, statutBody } = require('./commande.validation');
const controller = require('./commande.controller');

// Monté sur /api/marchand/commandes : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesCommandes() {
  const router = express.Router();
  router.get('/', validate({ query: listeQuery }), controller.lister);
  router.get('/:id', validate({ params: idParams }), controller.lire);
  router.get('/:id/recu', validate({ params: idParams }), controller.recu);
  router.patch('/:id/statut', validate({ params: idParams, body: statutBody }), controller.changerStatut);
  return router;
}

module.exports = { creerRoutesCommandes };
