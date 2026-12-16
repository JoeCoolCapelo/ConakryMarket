const { handler } = require('../../core/http');
const service = require('./promotion.service');

const lister = handler((req) => service.lister(req.boutique));
const creer = handler((req) => service.creer(req.boutique, req.body), 201);
const modifier = handler((req) => service.modifier(req.boutique, req.params.id, req.body));
const arreter = handler((req) => service.arreter(req.boutique, req.params.id));
const supprimer = async (req, res, next) => {
  try {
    await service.supprimer(req.boutique, req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

module.exports = { lister, creer, modifier, arreter, supprimer };
