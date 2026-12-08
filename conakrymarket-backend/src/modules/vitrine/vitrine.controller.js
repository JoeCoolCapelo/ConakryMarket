const service = require('./boutique.service');

async function infosBoutique(req, res, next) {
  try {
    res.json(await service.lireInfosPubliques(req.boutique, req.boutiqueDisponible));
  } catch (err) {
    next(err);
  }
}

module.exports = { infosBoutique };
