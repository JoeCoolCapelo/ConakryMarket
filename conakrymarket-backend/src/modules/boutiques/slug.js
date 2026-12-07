// Slugs de boutique (Global Constraints) : regex, longueur 3–40, mots réservés.
// Aucun accès direct à la base : trouverSlugLibre reçoit le client de transaction.

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LONGUEUR_MIN = 3;
const LONGUEUR_MAX = 40;
const MOTS_RESERVES = new Set([
  'admin', 'api', 'app', 'aide', 'assets', 'b', 'connexion', 'conakrymarket',
  'dashboard', 'inscription', 'static', 'support', 'www',
]);
const BASE_PAR_DEFAUT = 'boutique';
const TENTATIVES_MAX = 1000;

const sansTiretsExtremes = (s) => s.replace(/^-+|-+$/g, '');

function slugifier(texte) {
  const s = String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return sansTiretsExtremes(sansTiretsExtremes(s).slice(0, LONGUEUR_MAX));
}

function validerSlug(slug) {
  if (typeof slug !== 'string' || slug.length < LONGUEUR_MIN || slug.length > LONGUEUR_MAX || !SLUG_REGEX.test(slug)) {
    return { ok: false, code: 'SLUG_INVALIDE' };
  }
  if (MOTS_RESERVES.has(slug)) return { ok: false, code: 'SLUG_RESERVE' };
  return { ok: true };
}

// Essaie `base`, puis `base-2`, `base-3`… en sautant les candidats invalides
// (trop courts, réservés) et en tronquant la base pour rester sous 40 caractères.
async function trouverSlugLibre(base, tx) {
  const racine = slugifier(base) || BASE_PAR_DEFAUT;
  // 40 - 5 : un suffixe « -1000 » tronque au plus la base à 35 caractères.
  const existants = await tx.boutique.findMany({
    where: { slug: { startsWith: racine.slice(0, LONGUEUR_MAX - 5) } },
    select: { slug: true },
  });
  const pris = new Set(existants.map((b) => b.slug));
  for (let n = 1; n <= TENTATIVES_MAX; n++) {
    const suffixe = n === 1 ? '' : `-${n}`;
    const candidat = `${sansTiretsExtremes(racine.slice(0, LONGUEUR_MAX - suffixe.length))}${suffixe}`;
    if (!validerSlug(candidat).ok) continue;
    if (!pris.has(candidat)) return candidat;
  }
  throw new Error(`Aucun slug libre trouvé pour « ${racine} »`);
}

module.exports = { slugifier, validerSlug, trouverSlugLibre, MOTS_RESERVES };
