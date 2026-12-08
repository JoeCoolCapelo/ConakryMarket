const { handler } = require('../../core/http');
const service = require('./commande.service');

const lister = handler((req) => service.lister(req.boutique, req.query));
const lire = handler((req) => service.lire(req.boutique, req.params.id));
const changerStatut = handler((req) =>
  service.changerStatut(req.boutique.id, req.params.id, req.body.statut, { par: req.user.id }));

module.exports = { lister, lire, changerStatut };
