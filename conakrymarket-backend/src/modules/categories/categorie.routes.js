const express = require('express');
const { validate } = require('../../middlewares/validate');
const { creerCategorieBody, majCategorieBody, idParams } = require('./categorie.validation');
const controller = require('./categorie.controller');

// Monté sur /api/marchand/categories : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesCategories() {
  const router = express.Router();
  router.get('/', controller.lister);
  router.post('/', validate({ body: creerCategorieBody }), controller.creer);
  router.patch('/:id', validate({ params: idParams, body: majCategorieBody }), controller.modifier);
  router.delete('/:id', validate({ params: idParams }), controller.supprimer);
  return router;
}

module.exports = { creerRoutesCategories };
