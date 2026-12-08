// Règles de transition des statuts de commande (fonction pure).
// Ordre : nouvelle(0) < confirmee(1) < payee(2) < livree(3) ; on peut sauter des étapes vers l'avant.
// annulee est possible depuis nouvelle, confirmee ou payee ; livree et annulee sont définitifs.
const ORDRE = { nouvelle: 0, confirmee: 1, payee: 2, livree: 3 };
const ANNULABLES = new Set(['nouvelle', 'confirmee', 'payee']);

function transitionAutorisee(de, vers) {
  if (!(de in ORDRE)) return false; // annulee (définitif) ou statut inconnu
  if (vers === 'annulee') return ANNULABLES.has(de);
  if (!(vers in ORDRE)) return false;
  return ORDRE[vers] > ORDRE[de];
}

module.exports = { transitionAutorisee };
