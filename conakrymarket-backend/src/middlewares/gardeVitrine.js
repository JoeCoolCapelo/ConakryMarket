// Garde de la vitrine publique : recalcule le statut SANS l'écrire en base (lecture seule).
const { AppError } = require('../core/errors');
const { calculerStatut, estDisponible } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

// Règle partagée avec l'aperçu Open Graph : renvoie la boutique avec son statut recalculé et sa disponibilité.
async function evaluerDisponibilite(boutique) {
  const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
  const statut = calculerStatut(boutique, new Date(), Number(seuil));
  const recalculee = { ...boutique, statut };
  return { boutique: recalculee, disponible: estDisponible(recalculee) };
}

async function gardeVitrine(req, res, next) {
  try {
    const { boutique, disponible } = await evaluerDisponibilite(req.boutique);
    req.boutique = boutique;
    req.boutiqueDisponible = disponible;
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

module.exports = { evaluerDisponibilite, gardeVitrine, exigerBoutiqueDisponible };
