const { handler } = require('../../core/http');
const service = require('./boutiques.service');

const lister = handler((req) => service.lister(req.query));
const lire = handler((req) => service.lire(req.params.id));
const bloquer = handler((req) => service.bloquer(req.params.id, req.body));
const debloquer = handler((req) => service.debloquer(req.params.id));

module.exports = { lister, lire, bloquer, debloquer };
