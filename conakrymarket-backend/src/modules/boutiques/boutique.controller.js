const { handler } = require('../../core/http');
const service = require('./boutique.service');

const lire = handler((req) => service.lireBoutique(req.boutique));
const modifier = handler((req) => service.modifierBoutique(req.boutique, req.body));
const changerSlug = handler((req) => service.changerSlug(req.boutique, req.body.slug));
const remplacerMoyensPaiement = handler((req) => service.remplacerMoyensPaiement(req.boutique, req.body.moyens));

module.exports = { lire, modifier, changerSlug, remplacerMoyensPaiement };
