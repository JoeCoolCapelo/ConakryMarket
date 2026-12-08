const express = require('express');
const { resolveBoutiqueFromSlug } = require('../../middlewares/resolveBoutique');
const { gardeVitrine, exigerBoutiqueDisponible } = require('../../middlewares/gardeVitrine');
const { validate } = require('../../middlewares/validate');
const { creerLimiteurCommande } = require('../../middlewares/rateLimit');
const { listeProduitsQuery, avisQuery, commandeBody } = require('./vitrine.validation');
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
  // Limiteur instancié par app (compteurs propres à chaque createApp).
  router.post('/:slug/commandes', creerLimiteurCommande(), ...ouverte, validate({ body: commandeBody }), controller.creerCommande);
  return router;
}

module.exports = { creerRoutesVitrine };
