// Aligné sur conakrymarket-backend/src/modules/boutiques/slug.js : minuscules, accents retirés, [a-z0-9-], 40 caractères au plus.
// Le backend reste juge de la validité (3 caractères minimum, mots réservés) : ici on se contente de normaliser.
export const SLUG_LONGUEUR_MAX = 40;

const sansTiretsExtremes = (s) => s.replace(/^-+|-+$/g, '');

export const slugifier = (texte) => {
  const s = String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return sansTiretsExtremes(sansTiretsExtremes(s).slice(0, SLUG_LONGUEUR_MAX));
};
