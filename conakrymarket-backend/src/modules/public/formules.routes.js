const express = require('express');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { listerFormulesActives } = require('../abonnements/abonnement.service');

const cachePublic = (req, res, next) => {
  res.set('Cache-Control', 'public, max-age=300');
  next();
};

// Monté sur /api/public : liste publique des formules actives.
function creerRoutesFormules() {
  const router = express.Router();
  router.get('/formules', cachePublic, handler(async () => ({ formules: await listerFormulesActives(prismaAdmin) })));
  return router;
}

module.exports = { creerRoutesFormules };
