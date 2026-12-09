const { handler } = require('../../core/http');
const service = require('./notifications.service');

const lister = handler((req) => service.lister(req.query));
const renvoyer = handler((req) => service.renvoyer(req.params.id));

module.exports = { lister, renvoyer };
