const express = require('express');
const { protect, authorize } = require('../../middlewares/auth');
const { resolveBoutiqueFromUser } = require('../../middlewares/resolveBoutique');
const { gardeAbonnement } = require('../../middlewares/gardeAbonnement');
const { refuserBoutiqueBloquee } = require('../../middlewares/refuserBoutiqueBloquee');
const { creerRoutesAbonnement } = require('../abonnements/abonnement.routes');
const { creerRoutesBoutique } = require('../boutiques/boutique.routes');
const { creerRoutesImages } = require('./images.routes');
const { creerRoutesCategories } = require('../categories/categorie.routes');
const { creerRoutesProduits } = require('../produits/produit.routes');
const { creerRoutesCommandes } = require('../commandes/commande.routes');
const { creerRoutesClients } = require('../clients/client.routes');
const { creerRoutesAvis } = require('../avis/avis.routes');
const { creerRoutesStats } = require('../stats/stats.routes');
const { creerRoutesPromotions } = require('../promotions/promotion.routes');

// Routeur du dashboard marchand : chaîne commune (jeton, rôle, boutique du propriétaire), l'abonnement, puis la garde d'abonnement,
// puis un sous-routeur par ressource.
function creerRoutesMarchand() {
  const router = express.Router();
  router.use(protect, authorize('marchand'), resolveBoutiqueFromUser);
  // L'abonnement reste accessible aux boutiques suspendues (pour renouveler), pas aux bloquées.
  router.use('/abonnement', refuserBoutiqueBloquee, creerRoutesAbonnement());
  router.use(gardeAbonnement);
  router.use('/boutique', creerRoutesBoutique());
  router.use('/images', creerRoutesImages());
  router.use('/categories', creerRoutesCategories());
  router.use('/produits', creerRoutesProduits());
  router.use('/commandes', creerRoutesCommandes());
  router.use('/clients', creerRoutesClients());
  router.use('/avis', creerRoutesAvis());
  router.use('/stats', creerRoutesStats());
  router.use('/promotions', creerRoutesPromotions());
  return router;
}

module.exports = { creerRoutesMarchand };
