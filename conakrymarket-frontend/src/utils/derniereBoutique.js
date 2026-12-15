// Dernière boutique visitée par ce navigateur : l'accueil public ne montre qu'elle (aucune liste publique).
const CLE = 'cm:derniere-boutique';
const SLUG = /^[a-z0-9-]{1,100}$/;

export function retenirBoutique(slug) {
  try {
    if (SLUG.test(slug)) localStorage.setItem(CLE, slug);
  } catch { /* stockage indisponible (navigation privée) : rien à retenir */ }
}

export function lireDerniereBoutique() {
  try {
    const slug = localStorage.getItem(CLE);
    return slug && SLUG.test(slug) ? slug : null;
  } catch {
    return null;
  }
}

export function oublierBoutique() {
  try { localStorage.removeItem(CLE); } catch { /* rien */ }
}
