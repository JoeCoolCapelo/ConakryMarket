const { handler } = require('../../core/http');
const service = require('./abonnements.service');

const lister = handler((req) => service.lister(req.query));
const valider = handler((req) => service.valider(req.user, req.params.id, req.body));
const refuser = handler((req) => service.refuser(req.user, req.params.id, req.body));

module.exports = { lister, valider, refuser };
