const { handler } = require('../../core/http');
const service = require('./abonnement.service');

const lire = handler((req) => service.lire(req.boutique));
const creerDemande = handler((req) => service.creerDemande(req.boutique, req.body), 201);

module.exports = { lire, creerDemande };
