// Mémorise que le marchand a partagé le lien de sa boutique (étape du guide de démarrage).
// Clé par slug : le slug est la seule identité de boutique présente après un rechargement (le store n'est pas persisté).
export const cleLienPartage = (slug) => `lien-partage:${slug}`;

// Après un changement de slug, l'indicateur suit la boutique.
export const migrerLienPartage = (ancienSlug, nouveauSlug) => {
  if (ancienSlug === nouveauSlug || localStorage.getItem(cleLienPartage(ancienSlug)) !== '1') return;
  localStorage.setItem(cleLienPartage(nouveauSlug), '1');
  localStorage.removeItem(cleLienPartage(ancienSlug));
};
