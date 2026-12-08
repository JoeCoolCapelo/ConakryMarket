// Normalisation des termes de recherche du tableau de bord (commandes, clients).
const NUMERO_MAX = 2147483647; // colonne Int
const REFERENCE = /^CMD-(\d+)$/i;

// { reference } si « CMD-<n> » ; { chiffres } si le terme est un numéro de téléphone ou un nombre
// (espaces, points, tirets, parenthèses, +224 / 00224 retirés) ; sinon { texte }.
function analyserRecherche(brut) {
  const q = String(brut).trim();
  const ref = REFERENCE.exec(q);
  if (ref) return { reference: Number(ref[1]) };
  const sansSeparateurs = q.replace(/[\s.\-()]/g, '');
  if (/^\+?\d+$/.test(sansSeparateurs) || /^00\d+$/.test(sansSeparateurs)) {
    let chiffres = sansSeparateurs.replace(/^\+/, '');
    if (chiffres.startsWith('00224')) chiffres = chiffres.slice(5);
    else if (sansSeparateurs.startsWith('+224')) chiffres = chiffres.slice(3);
    if (chiffres) return { chiffres };
  }
  return { texte: q };
}

const numeroValide = (n) => Number.isSafeInteger(n) && n <= NUMERO_MAX;

module.exports = { analyserRecherche, numeroValide };
