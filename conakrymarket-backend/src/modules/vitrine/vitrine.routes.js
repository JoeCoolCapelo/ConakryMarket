const express = require('express');
const { resolveBoutiqueFromSlug } = require('../../middlewares/resolveBoutique');
const { gardeVitrine } = require('../../middlewares/gardeVitrine');
const controller = require('./vitrine.controller');

// Toutes les routes commencent par /:slug et enchaînent resolveBoutiqueFromSlug, gardeVitrine.
function creerRoutesVitrine() {
  const router = express.Router({ mergeParams: true });
  const base = [resolveBoutiqueFromSlug, gardeVitrine];
  router.get('/:slug', ...base, controller.infosBoutique);
  return router;
}

module.exports = { creerRoutesVitrine };
