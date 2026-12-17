import api from './api';

const base = (slug) => `/vitrine/${encodeURIComponent(slug)}`;

export const infosBoutique = async (slug, config) => (await api.get(base(slug), config)).data;
export const categories = async (slug) => (await api.get(`${base(slug)}/categories`)).data;
export const produits = async (slug, params) => (await api.get(`${base(slug)}/produits`, { params })).data;
export const produit = async (slug, produitSlug) => (await api.get(`${base(slug)}/produits/${encodeURIComponent(produitSlug)}`)).data;
export const avisProduit = async (slug, produitSlug, params) =>
  (await api.get(`${base(slug)}/produits/${encodeURIComponent(produitSlug)}/avis`, { params })).data;
export const passerCommande = async (slug, commande, config) => (await api.post(`${base(slug)}/commandes`, commande, config)).data;
export const suivi = async (slug, jeton, config) => (await api.get(`${base(slug)}/suivi/${encodeURIComponent(jeton)}`, config)).data;
export const deposerAvis = async (slug, jeton, avis, config) =>
  (await api.post(`${base(slug)}/suivi/${encodeURIComponent(jeton)}/avis`, avis, config)).data;
