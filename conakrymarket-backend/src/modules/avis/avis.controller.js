const { handler } = require('../../core/http');
const service = require('./avis.service');

const lister = handler((req) => service.lister(req.boutique, req.query));
const modifierMasque = handler((req) => service.modifierMasque(req.boutique, req.params.id, req.body.masque));

module.exports = { lister, modifierMasque };
