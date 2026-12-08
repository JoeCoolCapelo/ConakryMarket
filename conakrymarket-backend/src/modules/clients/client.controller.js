const { handler } = require('../../core/http');
const service = require('./client.service');

const lister = handler((req) => service.lister(req.boutique, req.query));
const lire = handler((req) => service.lire(req.boutique, req.params.id));

module.exports = { lister, lire };
