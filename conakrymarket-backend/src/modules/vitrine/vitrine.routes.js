const express = require('express');
const { resolveBoutiqueFromSlug } = require('../../middlewares/resolveBoutique');
const { gardeVitrine, exigerBoutiqueDisponible } = require('../../middlewares/gardeVitrine');
const { validate } = require('../../middlewares/validate');
const { listeProduitsQuery, avisQuery } = require('./vitrine.validation');
const controller = require('./vitrine.controller');

// Toutes les routes commencent par /:slug et enchaînent resolveBoutiqueFromSlug, gardeVitrine.
function creerRoutesVitrine() {
  const router = express.Router({ mergeParams: true });
  const base = [resolveBoutiqueFromSlug, gardeVitrine];
  router.get('/:slug', ...base, controller.infosBoutique);
  const ouverte = [...base, exigerBoutiqueDisponible];
  router.get('/:slug/categories', ...ouverte, controller.categories);
  router.get('/:slug/produits', ...ouverte, validate({ query: listeProduitsQuery }), controller.produits);
  router.get('/:slug/produits/:produitSlug', ...ouverte, controller.produit);
  router.get('/:slug/produits/:produitSlug/avis', ...ouverte, validate({ query: avisQuery }), controller.avis);
  return router;
}

module.exports = { creerRoutesVitrine };
