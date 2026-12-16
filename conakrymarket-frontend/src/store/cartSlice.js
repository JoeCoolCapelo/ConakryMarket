import { createSlice } from '@reduxjs/toolkit';

const PREFIXE = 'panier:';

// Un panier par boutique : clé localStorage `panier:<slug>`, état cart.parSlug[slug].
const chargerParniers = () => {
  const parSlug = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const cle = localStorage.key(i);
    if (!cle || !cle.startsWith(PREFIXE)) continue;
    try {
      const lignes = JSON.parse(localStorage.getItem(cle));
      if (Array.isArray(lignes) && lignes.length) parSlug[cle.slice(PREFIXE.length)] = lignes;
    } catch {
      // panier corrompu : ignoré
    }
  }
  return parSlug;
};

const persister = (slug, lignes) => {
  if (lignes && lignes.length) localStorage.setItem(PREFIXE + slug, JSON.stringify(lignes));
  else localStorage.removeItem(PREFIXE + slug);
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: { parSlug: chargerParniers() },
  reducers: {
    ajouter: (state, { payload: { slug, article } }) => {
      const lignes = state.parSlug[slug] || (state.parSlug[slug] = []);
      const quantite = article.quantite || 1;
      const existante = lignes.find((l) => l.produit_id === article.produit_id);
      if (existante) {
        existante.quantite += quantite;
        existante.prix = article.prix; // prix du moment (promo apparue ou terminée depuis le premier ajout)
      }
      else lignes.push({ ...article, quantite });
      persister(slug, lignes);
    },
    changerQuantite: (state, { payload: { slug, produit_id, quantite } }) => {
      const lignes = state.parSlug[slug];
      const ligne = lignes?.find((l) => l.produit_id === produit_id);
      if (ligne && quantite > 0) ligne.quantite = quantite;
      persister(slug, lignes);
    },
    retirer: (state, { payload: { slug, produit_id } }) => {
      const lignes = (state.parSlug[slug] || []).filter((l) => l.produit_id !== produit_id);
      if (lignes.length) state.parSlug[slug] = lignes;
      else delete state.parSlug[slug];
      persister(slug, lignes);
    },
    // Met à jour les prix payés des lignes (409 PRIX_MODIFIE) : prix = { [produit_id]: prix effectif }.
    majPrix: (state, { payload: { slug, prix } }) => {
      const lignes = state.parSlug[slug];
      if (!lignes) return;
      for (const l of lignes) if (prix[l.produit_id] !== undefined) l.prix = prix[l.produit_id];
      persister(slug, lignes);
    },
    vider: (state, { payload: slug }) => {
      delete state.parSlug[slug];
      persister(slug, []);
    },
  },
});

export const { ajouter, changerQuantite, retirer, majPrix, vider } = cartSlice.actions;

const PANIER_VIDE = [];
export const selectPanier = (slug) => (state) => state.cart.parSlug[slug] || PANIER_VIDE;
export const selectTotal = (slug) => (state) =>
  (state.cart.parSlug[slug] || PANIER_VIDE).reduce((total, l) => total + l.prix * l.quantite, 0);
export const selectNombreArticles = (slug) => (state) =>
  (state.cart.parSlug[slug] || PANIER_VIDE).reduce((n, l) => n + l.quantite, 0);

export default cartSlice.reducer;
