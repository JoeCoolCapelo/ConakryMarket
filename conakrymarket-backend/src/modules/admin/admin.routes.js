const express = require('express');
const { protect, authorize } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const schemas = require('./abonnements.validation');
const abonnements = require('./abonnements.controller');
const formulesSchemas = require('./formules.validation');
const formules = require('./formules.controller');
const reglagesSchemas = require('./reglages.validation');
const reglages = require('./reglages.controller');
const boutiquesSchemas = require('./boutiques.validation');
const boutiques = require('./boutiques.controller');
const stats = require('./stats.controller');
const notificationsSchemas = require('./notifications.validation');
const notifications = require('./notifications.controller');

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
  router.get('/boutiques', validate({ query: boutiquesSchemas.listeQuery }), boutiques.lister);
  router.get('/boutiques/:id', validate({ params: boutiquesSchemas.idParams }), boutiques.lire);
  router.post('/boutiques/:id/bloquer', validate({ params: boutiquesSchemas.idParams, body: boutiquesSchemas.bloquerBody }), boutiques.bloquer);
  router.post('/boutiques/:id/debloquer', validate({ params: boutiquesSchemas.idParams, body: boutiquesSchemas.debloquerBody }), boutiques.debloquer);
  router.get('/stats', stats.lire);
  router.get('/notifications', validate({ query: notificationsSchemas.listeQuery }), notifications.lister);
  router.post('/notifications/:id/renvoyer', validate({ params: notificationsSchemas.idParams, body: notificationsSchemas.renvoyerBody }), notifications.renvoyer);
  return router;
}

module.exports = { creerRoutesAdmin };
