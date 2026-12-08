const express = require('express');
const { validate } = require('../../middlewares/validate');
const { creerProduitBody, majProduitBody, idParams, listeQuery } = require('./produit.validation');
const controller = require('./produit.controller');

// Monté sur /api/marchand/produits : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesProduits() {
  const router = express.Router();
  router.get('/', validate({ query: listeQuery }), controller.lister);
  router.get('/:id', validate({ params: idParams }), controller.lire);
  router.post('/', validate({ body: creerProduitBody }), controller.creer);
  router.patch('/:id', validate({ params: idParams, body: majProduitBody }), controller.modifier);
  router.delete('/:id', validate({ params: idParams }), controller.supprimer);
  return router;
}

module.exports = { creerRoutesProduits };
