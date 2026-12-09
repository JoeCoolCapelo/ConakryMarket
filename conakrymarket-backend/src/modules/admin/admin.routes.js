const express = require('express');
const { protect, authorize } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const schemas = require('./abonnements.validation');
const abonnements = require('./abonnements.controller');
const formulesSchemas = require('./formules.validation');
const formules = require('./formules.controller');
const reglagesSchemas = require('./reglages.validation');
const reglages = require('./reglages.controller');

// Monté sur /api/admin. Le plan 5 y ajoute ses routes.
function creerRoutesAdmin() {
  const router = express.Router();
  router.use(protect, authorize('admin'));
  router.get('/abonnements', validate({ query: schemas.listeQuery }), abonnements.lister);
  router.post('/abonnements/:id/valider', validate({ params: schemas.idParams, body: schemas.validerBody }), abonnements.valider);
  router.post('/abonnements/:id/refuser', validate({ params: schemas.idParams, body: schemas.refuserBody }), abonnements.refuser);
  router.get('/formules', formules.lister);
  router.post('/formules', validate({ body: formulesSchemas.creerBody }), formules.creer);
  router.patch('/formules/:id', validate({ params: formulesSchemas.idParams, body: formulesSchemas.modifierBody }), formules.modifier);
  router.get('/reglages', reglages.lire);
  router.patch('/reglages', validate({ body: reglagesSchemas.modifierBody }), reglages.modifier);
  return router;
}

module.exports = { creerRoutesAdmin };
