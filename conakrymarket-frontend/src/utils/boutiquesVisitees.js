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
