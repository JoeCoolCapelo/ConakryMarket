const express = require('express');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { listerFormulesActives } = require('../abonnements/abonnement.service');

// Monté sur /api/public : liste publique des formules actives.
function creerRoutesFormules() {
  const router = express.Router();
  router.get('/formules', handler(async () => ({ formules: await listerFormulesActives(prismaAdmin) })));
  return router;
}

module.exports = { creerRoutesFormules };
