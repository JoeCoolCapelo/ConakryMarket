// Garde d'abonnement : recalcule le statut, le persiste s'il change, coupe l'accès si bloquée/suspendue.
const { AppError } = require('../core/errors');
const { calculerStatut, JOUR_MS } = require('../modules/boutiques/statut');
const { appliquerTransition } = require('../jobs/statutsAbonnements');
const { lireReglage } = require('../modules/reglages/reglages.service');

async function gardeAbonnement(req, res, next) {
  try {
    const maintenant = new Date();
    const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
    const statut = calculerStatut(req.boutique, maintenant, Number(seuil));

    if (statut !== req.boutique.statut) {
      // Écriture gardée par les valeurs lues : une validation admin concurrente n'est pas écrasée.
      await appliquerTransition(req.boutique, statut);
      req.boutique = { ...req.boutique, statut };
    }

    if (req.boutique.bloquee_par_admin) {
      return next(new AppError('Votre boutique a été bloquée. Contactez le support.', 403, 'BOUTIQUE_BLOQUEE'));
    }
    if (statut === 'suspendue') {
      return next(
        new AppError('Votre abonnement a expiré. Renouvelez-le pour réactiver votre boutique.', 403, 'BOUTIQUE_SUSPENDUE')
      );
    }
    if (statut === 'alerte') {
      const jours = Math.ceil((req.boutique.date_fin_abonnement - maintenant) / JOUR_MS);
      res.set('X-Abonnement-Alerte', String(jours));
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { gardeAbonnement };
