// Boutiques visitées depuis ce téléphone, pour « Mon espace » de l'application (aucune liste publique).
// La plus récente en premier ; on garde le nom et le logo pour afficher la liste sans appel au serveur.
const CLE = 'cm:boutiques-visitees';
const MAX = 30;
const SLUG = /^[a-z0-9-]{1,100}$/;

export function lireBoutiquesVisitees() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE));
    return Array.isArray(liste) ? liste.filter((b) => b && SLUG.test(b.slug) && typeof b.nom === 'string') : [];
  } catch {
    return [];
  }
}

export function retenirBoutiqueVisitee({ slug, nom, logo_url }) {
  if (!SLUG.test(slug || '') || !nom) return;
  try {
    const autres = lireBoutiquesVisitees().filter((b) => b.slug !== slug);
    const liste = [{ slug, nom, logo_url: logo_url || null }, ...autres].slice(0, MAX);
    localStorage.setItem(CLE, JSON.stringify(liste));
  } catch { /* stockage indisponible (navigation privée) : rien à retenir */ }
}

export function oublierBoutiqueVisitee(slug) {
  try {
    localStorage.setItem(CLE, JSON.stringify(lireBoutiquesVisitees().filter((b) => b.slug !== slug)));
  } catch { /* rien */ }
}

// Boutique du vendeur qui utilise ce téléphone : gardée après la déconnexion, pour que l'appli et l'accueil
// lui remontrent toujours sa boutique (et seulement elle) à la réouverture.
const CLE_VENDEUR = 'cm:boutique-vendeur';

export function retenirBoutiqueVendeur(boutique) {
  if (!boutique || !SLUG.test(boutique.slug || '')) return;
  try {
    const actuelle = lireBoutiqueVendeur();
    const nom = boutique.nom || (actuelle?.slug === boutique.slug ? actuelle.nom : null);
    localStorage.setItem(CLE_VENDEUR, JSON.stringify({
      slug: boutique.slug,
      nom: nom || boutique.slug,
      logo_url: boutique.logo_url ?? (actuelle?.slug === boutique.slug ? actuelle.logo_url : null) ?? null,
    }));
  } catch { /* stockage indisponible : rien à retenir */ }
}

export function lireBoutiqueVendeur() {
  try {
    const b = JSON.parse(localStorage.getItem(CLE_VENDEUR));
    return b && SLUG.test(b.slug) && typeof b.nom === 'string' ? b : null;
  } catch {
    return null;
  }
}

// « Retrouver une boutique » : accepte le lien reçu (avec ou sans https://, avec ou sans sous-page)
// ou l'identifiant seul (ce qui suit /b/ dans le lien). Pas de recherche par nom : aucune liste publique.
export function extraireSlugBoutique(saisie) {
  const texte = (saisie || '').trim();
  const lien = texte.match(/\/b\/([^/?#\s]+)/i);
  let slug = lien ? lien[1] : texte;
  try { slug = decodeURIComponent(slug); } catch { return null; }
  slug = slug.toLowerCase();
  return SLUG.test(slug) ? slug : null;
}
