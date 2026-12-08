// Calcul des périodes d'abonnement (plan 4). Fonctions pures, sans base, en UTC.
const { calculerStatut } = require('../boutiques/statut');

const MOIS_PAR_DUREE = { mensuel: 1, annuel: 12 };

// +1 mois (mensuel) ou +12 mois (annuel) ; le jour est ramené au dernier jour du mois s'il n'existe pas.
function ajouterDuree(date, duree) {
  const mois = MOIS_PAR_DUREE[duree];
  if (!mois) throw new Error(`Durée inconnue : ${duree}`);
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + mois;
  const annee = Math.floor(total / 12);
  const m = total % 12;
  const dernierJour = new Date(Date.UTC(annee, m + 1, 0)).getUTCDate();
  const resultat = new Date(date.getTime());
  resultat.setUTCFullYear(annee, m, Math.min(date.getUTCDate(), dernierJour));
  return resultat;
}

const plusTard = (a, b) => (a > b ? a : b);

// boutique : ligne en base ; demande : { formule_id, duree }.
function calculerPeriode({ boutique, demande, maintenant, seuilAlerteJours }) {
  const statut = calculerStatut(boutique, maintenant, seuilAlerteJours);
  const etaitSuspendue = statut === 'suspendue';
  let date_debut = maintenant;
  if (!etaitSuspendue && demande.formule_id === boutique.formule_id) {
    // Même formule : les jours restants (essai ou abonnement) ne sont pas perdus.
    const echeance = statut === 'essai' ? boutique.date_fin_essai : boutique.date_fin_abonnement;
    date_debut = plusTard(echeance, maintenant);
  }
  return { date_debut, date_fin: ajouterDuree(date_debut, demande.duree), etaitSuspendue };
}

module.exports = { ajouterDuree, calculerPeriode };
