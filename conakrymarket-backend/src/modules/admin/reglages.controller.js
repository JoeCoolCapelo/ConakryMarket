const { handler } = require('../../core/http');
const service = require('./reglages.service');

const lire = handler(() => service.lire());
const modifier = handler((req) => service.modifier(req.body));

module.exports = { lire, modifier };
