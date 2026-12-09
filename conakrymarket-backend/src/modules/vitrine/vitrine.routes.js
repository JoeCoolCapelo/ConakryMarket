const express = require('express');
const { resolveBoutiqueFromSlug } = require('../../middlewares/resolveBoutique');
const { gardeVitrine, exigerBoutiqueDisponible } = require('../../middlewares/gardeVitrine');
const { validate } = require('../../middlewares/validate');
const { creerLimiteurCommande, creerLimiteurAvis, creerLimiteurLectureVitrine } = require('../../middlewares/rateLimit');
const { listeProduitsQuery, avisQuery, commandeBody, avisBody } = require('./vitrine.validation');
const controller = require('./vitrine.controller');

// Toutes les routes commencent par /:slug et enchaînent resolveBoutiqueFromSlug, gardeVitrine.
function creerRoutesVitrine() {
  const router = express.Router({ mergeParams: true });
  // Limiteur de lecture instancié par app, monté uniquement sur les GET (avant toute requête en base).
  const limiteLecture = creerLimiteurLectureVitrine();
  const base = [resolveBoutiqueFromSlug, gardeVitrine];
  router.get('/:slug', limiteLecture, ...base, controller.infosBoutique);
  const ouverte = [...base, exigerBoutiqueDisponible];
  router.get('/:slug/categories', limiteLecture, ...ouverte, controller.categories);
  router.get('/:slug/produits', limiteLecture, ...ouverte, validate({ query: listeProduitsQuery }), controller.produits);
  router.get('/:slug/produits/:produitSlug', limiteLecture, ...ouverte, controller.produit);
  router.get('/:slug/produits/:produitSlug/avis', limiteLecture, ...ouverte, validate({ query: avisQuery }), controller.avis);
  // Limiteur instancié par app (compteurs propres à chaque createApp).
  router.post('/:slug/commandes', creerLimiteurCommande(), ...ouverte, validate({ body: commandeBody }), controller.creerCommande);
  // Suivi : sans exigerBoutiqueDisponible (lisible même boutique suspendue, spec §6.5).
  router.get('/:slug/suivi/:jeton', limiteLecture, ...base, controller.lireSuivi);
  router.post('/:slug/suivi/:jeton/avis', creerLimiteurAvis(), ...ouverte, validate({ body: avisBody }), controller.deposerAvis);
  return router;
}

module.exports = { creerRoutesVitrine };
