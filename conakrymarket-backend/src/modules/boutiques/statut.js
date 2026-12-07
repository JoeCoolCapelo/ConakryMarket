// Calcul du statut d'abonnement d'une boutique (spec §6.5). Fonctions pures.
const JOUR_MS = 24 * 60 * 60 * 1000;

function calculerStatut({ date_fin_essai, date_fin_abonnement }, maintenant, seuilAlerteJours) {
  if (date_fin_abonnement && date_fin_abonnement > maintenant) {
    const joursRestants = (date_fin_abonnement - maintenant) / JOUR_MS;
    return joursRestants <= seuilAlerteJours ? 'alerte' : 'active';
  }
  if (date_fin_essai && date_fin_essai > maintenant) return 'essai';
  return 'suspendue';
}

// Visible sur la vitrine publique : non bloquée et non suspendue.
function estDisponible(boutique) {
  return !boutique.bloquee_par_admin && boutique.statut !== 'suspendue';
}

module.exports = { calculerStatut, estDisponible, JOUR_MS };
