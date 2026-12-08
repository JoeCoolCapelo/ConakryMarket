// Garde de la vitrine publique : recalcule le statut SANS l'écrire en base (lecture seule).
const { AppError } = require('../core/errors');
const { calculerStatut, estDisponible } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

async function gardeVitrine(req, res, next) {
  try {
    const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
    const statut = calculerStatut(req.boutique, new Date(), Number(seuil));
    req.boutique = { ...req.boutique, statut };
    req.boutiqueDisponible = estDisponible(req.boutique);
    return next();
  } catch (err) {
    return next(err);
  }
}

// À placer après gardeVitrine sur les routes qui exigent une boutique ouverte.
function exigerBoutiqueDisponible(req, res, next) {
  if (!req.boutiqueDisponible) {
    return next(new AppError('Cette boutique est temporairement indisponible.', 403, 'BOUTIQUE_INDISPONIBLE'));
  }
  return next();
}

module.exports = { gardeVitrine, exigerBoutiqueDisponible };
