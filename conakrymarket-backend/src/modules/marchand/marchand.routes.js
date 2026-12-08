const express = require('express');
const { protect, authorize } = require('../../middlewares/auth');
const { resolveBoutiqueFromUser } = require('../../middlewares/resolveBoutique');
const { gardeAbonnement } = require('../../middlewares/gardeAbonnement');
const { creerRoutesBoutique } = require('../boutiques/boutique.routes');

// Routeur du dashboard marchand : chaîne commune (jeton, rôle, boutique du propriétaire, abonnement),
// puis un sous-routeur par ressource.
function creerRoutesMarchand() {
  const router = express.Router();
  router.use(protect, authorize('marchand'), resolveBoutiqueFromUser, gardeAbonnement);
  router.use('/boutique', creerRoutesBoutique());
  return router;
}

module.exports = { creerRoutesMarchand };
