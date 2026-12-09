// Utilitaires de mise en forme des emails : échappement HTML, sujet sur une ligne, montants en GNF, liens.

const ECHAPPEMENTS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function echapperHtml(valeur) {
  if (valeur === null || valeur === undefined) return '';
  return String(valeur).replace(/[&<>"']/g, (c) => ECHAPPEMENTS[c]);
}

// Une seule ligne (anti injection d'en-têtes), 200 caractères au plus.
function ligneSujet(valeur) {
  return String(valeur ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
}

// 150000n -> '150 000 GNF' (séparateur de milliers : espace insécable étroite U+202F).
function formaterGnf(montant) {
  const chiffres = BigInt(montant).toString();
  return `${chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')} GNF`;
}

// Base des liens : Task 2 la lira dans config.frontendUrl.
function lienFrontend(chemin) {
  const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${base}${chemin}`;
}

module.exports = { echapperHtml, ligneSujet, formaterGnf, lienFrontend };
