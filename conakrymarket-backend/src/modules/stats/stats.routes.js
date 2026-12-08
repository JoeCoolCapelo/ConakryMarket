const express = require('express');
const { validate } = require('../../middlewares/validate');
const { statsQuery } = require('./stats.validation');
const controller = require('./stats.controller');

// Monté sur /api/marchand/stats : req.boutique est déjà résolue par la chaîne commune.
function creerRoutesStats() {
  const router = express.Router();
  router.get('/', validate({ query: statsQuery }), controller.lire);
  return router;
}

module.exports = { creerRoutesStats };
