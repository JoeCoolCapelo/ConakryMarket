// Commandes passées depuis ce navigateur, par boutique : le client les retrouve dans l'onglet « Commandes ».
// Seul le jeton de suivi (secret) donne accès au détail ; on garde aussi de quoi afficher la liste hors ligne.
const MAX = 20;
const cle = (slug) => `commandes:${slug}`;
const JETON = /^[A-Za-z0-9_-]{16,100}$/;

export function lireMesCommandes(slug) {
  try {
    const liste = JSON.parse(localStorage.getItem(cle(slug)));
    return Array.isArray(liste) ? liste.filter((c) => c && JETON.test(c.jeton)) : [];
  } catch {
    return [];
  }
}

export function retenirCommande(slug, { jeton, reference, montant_total, cree_le }) {
  if (!JETON.test(jeton || '')) return;
  try {
    const autres = lireMesCommandes(slug).filter((c) => c.jeton !== jeton);
    const liste = [{ jeton, reference, montant_total, cree_le }, ...autres].slice(0, MAX);
    localStorage.setItem(cle(slug), JSON.stringify(liste));
  } catch { /* stockage indisponible (navigation privée) : la commande reste accessible par son lien */ }
}

// Accepte un lien de suivi complet (/b/<slug>/suivi/<jeton>, avec ou sans domaine) ou le jeton seul.
export function extraireJeton(saisie) {
  const texte = (saisie || '').trim();
  const lien = texte.match(/\/suivi\/([A-Za-z0-9_-]+)/);
  const jeton = lien ? lien[1] : texte;
  return JETON.test(jeton) ? jeton : null;
}
