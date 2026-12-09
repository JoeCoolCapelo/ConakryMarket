import api from './api';

const data = (promesse) => promesse.then((r) => r.data);

// Abonnements
export const listerAbonnements = (params) => data(api.get('/admin/abonnements', { params }));
export const validerAbonnement = (id, corps, config) => data(api.post(`/admin/abonnements/${id}/valider`, corps, config));
export const refuserAbonnement = (id, corps, config) => data(api.post(`/admin/abonnements/${id}/refuser`, corps, config));

// Formules
export const listerFormules = () => data(api.get('/admin/formules'));
export const creerFormule = (corps, config) => data(api.post('/admin/formules', corps, config));
export const modifierFormule = (id, corps, config) => data(api.patch(`/admin/formules/${id}`, corps, config));

// Réglages
export const lireReglages = () => data(api.get('/admin/reglages'));
export const modifierReglages = (corps, config) => data(api.patch('/admin/reglages', corps, config));

// Boutiques
export const listerBoutiques = (params) => data(api.get('/admin/boutiques', { params }));
export const lireBoutique = (id) => data(api.get(`/admin/boutiques/${id}`));
export const bloquerBoutique = (id, corps, config) => data(api.post(`/admin/boutiques/${id}/bloquer`, corps, config));
export const debloquerBoutique = (id, corps, config) => data(api.post(`/admin/boutiques/${id}/debloquer`, corps, config));

// Statistiques
export const stats = () => data(api.get('/admin/stats'));

// Notifications (emails)
export const listerNotifications = (params) => data(api.get('/admin/notifications', { params }));
export const renvoyerNotification = (id, corps, config) => data(api.post(`/admin/notifications/${id}/renvoyer`, corps, config));
