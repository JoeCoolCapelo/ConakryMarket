import api from './api';

const data = (promesse) => promesse.then((r) => r.data);

// Abonnement (reste accessible aux boutiques suspendues)
export const lireAbonnement = () => data(api.get('/marchand/abonnement'));
export const demanderAbonnement = (corps, config) => data(api.post('/marchand/abonnement/demandes', corps, config));

// Boutique : ajoute alerteJours (en-tête X-Abonnement-Alerte : nombre de jours restants, ou null).
export const lireBoutique = async () => {
  const response = await api.get('/marchand/boutique');
  const brut = response.headers?.['x-abonnement-alerte'];
  const jours = brut === undefined || brut === null || brut === '' ? NaN : Number(brut);
  return { ...response.data, alerteJours: Number.isFinite(jours) ? jours : null };
};
export const modifierBoutique = (corps, config) => data(api.patch('/marchand/boutique', corps, config));
export const changerSlug = (corps, config) => data(api.patch('/marchand/boutique/slug', corps, config));
export const remplacerMoyensPaiement = (corps, config) => data(api.put('/marchand/boutique/moyens-paiement', corps, config));

// Images (multipart) → { url }
export const televerserImage = (fichier, config) => {
  const formData = new FormData();
  formData.append('image', fichier);
  return data(api.post('/marchand/images', formData, { ...config, headers: { 'Content-Type': 'multipart/form-data' } }));
};

// Catégories
export const listerCategories = () => data(api.get('/marchand/categories'));
export const creerCategorie = (corps, config) => data(api.post('/marchand/categories', corps, config));
export const modifierCategorie = (id, corps, config) => data(api.patch(`/marchand/categories/${id}`, corps, config));
export const supprimerCategorie = (id, config) => data(api.delete(`/marchand/categories/${id}`, config));

// Promotions
export const listerPromotions = () => data(api.get('/marchand/promotions'));
export const creerPromotion = (corps, config) => data(api.post('/marchand/promotions', corps, config));
export const modifierPromotion = (id, corps, config) => data(api.patch(`/marchand/promotions/${id}`, corps, config));
export const arreterPromotion = (id, config) => data(api.post(`/marchand/promotions/${id}/arreter`, undefined, config));
export const supprimerPromotion = (id, config) => data(api.delete(`/marchand/promotions/${id}`, config));

// Produits
export const listerProduits = (params) => data(api.get('/marchand/produits', { params }));
export const lireProduit = (id) => data(api.get(`/marchand/produits/${id}`));
export const creerProduit = (corps, config) => data(api.post('/marchand/produits', corps, config));
export const modifierProduit = (id, corps, config) => data(api.patch(`/marchand/produits/${id}`, corps, config));
export const supprimerProduit = (id, config) => data(api.delete(`/marchand/produits/${id}`, config));

// Commandes
export const listerCommandes = (params) => data(api.get('/marchand/commandes', { params }));
export const lireCommande = (id) => data(api.get(`/marchand/commandes/${id}`));
// Reçu PDF d'une commande payée ou livrée : le fichier et son nom (donné par le serveur).
export const recuCommande = async (id) => {
  const r = await api.get(`/marchand/commandes/${id}/recu`, { responseType: 'blob', silencieux: true });
  const nom = /filename="([^"]+)"/.exec(r.headers?.['content-disposition'] || '')?.[1] || `Recu-${id}.pdf`;
  return { blob: r.data, nomFichier: nom };
};
export const changerStatutCommande = (id, corps, config) => data(api.patch(`/marchand/commandes/${id}/statut`, corps, config));

// Clients
export const listerClients = (params) => data(api.get('/marchand/clients', { params }));
export const lireClient = (id) => data(api.get(`/marchand/clients/${id}`));

// Avis
export const listerAvis = (params) => data(api.get('/marchand/avis', { params }));
export const modifierAvis = (id, corps, config) => data(api.patch(`/marchand/avis/${id}`, corps, config));

// Statistiques
export const stats = (params) => data(api.get('/marchand/stats', { params }));
