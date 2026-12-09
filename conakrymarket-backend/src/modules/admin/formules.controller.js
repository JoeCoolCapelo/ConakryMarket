const { handler } = require('../../core/http');
const service = require('./formules.service');

const lister = handler(() => service.lister());
const creer = handler((req) => service.creer(req.body), 201);
const modifier = handler((req) => service.modifier(req.params.id, req.body));

module.exports = { lister, creer, modifier };
