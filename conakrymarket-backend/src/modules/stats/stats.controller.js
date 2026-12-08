const { handler } = require('../../core/http');
const service = require('./stats.service');

const lire = handler((req) => service.lire(req.boutique, req.query.mois));

module.exports = { lire };
