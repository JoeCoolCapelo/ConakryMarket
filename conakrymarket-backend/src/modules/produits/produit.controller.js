const { handler } = require('../../core/http');
const service = require('./produit.service');

const lister = handler((req) => service.lister(req.boutique, req.query));
const lire = handler((req) => service.lire(req.boutique, req.params.id));
const creer = handler((req) => service.creer(req.boutique, req.body), 201);
const modifier = handler((req) => service.modifier(req.boutique, req.params.id, req.body));
const supprimer = async (req, res, next) => {
  try {
    await service.supprimer(req.boutique, req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

module.exports = { lister, lire, creer, modifier, supprimer };
