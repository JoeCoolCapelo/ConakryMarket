// Garde de la vitrine publique : recalcule le statut SANS l'écrire en base (lecture seule).
const { AppError } = require('../core/errors');
const { calculerStatut, estDisponible } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

// Règle partagée avec l'aperçu Open Graph : renvoie la boutique avec son statut recalculé et sa disponibilité.
// « En préparation » : le propriétaire n'a pas encore confirmé son adresse email, la boutique reste cachée.
// La boutique doit être lue avec INCLURE_PROPRIETAIRE ; sans cette information elle est traitée comme cachée.
async function evaluerDisponibilite(boutique) {
  const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
  const statut = calculerStatut(boutique, new Date(), Number(seuil));
  const recalculee = { ...boutique, statut };
  const enPreparation = !boutique.proprietaire?.email_verifie_le;
  return { boutique: recalculee, disponible: !enPreparation && estDisponible(recalculee), en_preparation: enPreparation };
}

async function gardeVitrine(req, res, next) {
  try {
    const { boutique, disponible, en_preparation } = await evaluerDisponibilite(req.boutique);
    req.boutique = boutique;
    req.boutiqueDisponible = disponible;
    req.boutiqueEnPreparation = en_preparation;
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

// À passer en « include » à la lecture de la boutique par slug (vitrine, aperçu Open Graph).
const INCLURE_PROPRIETAIRE = { proprietaire: { select: { email_verifie_le: true } } };

module.exports = { INCLURE_PROPRIETAIRE, evaluerDisponibilite, gardeVitrine, exigerBoutiqueDisponible };
