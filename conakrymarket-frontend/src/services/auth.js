import api from './api';

export const inscription = async (donnees) => (await api.post('/auth/inscription', donnees)).data;
export const connexion = async (identifiants) => (await api.post('/auth/connexion', identifiants)).data;
export const moi = async () => (await api.get('/auth/moi')).data;
export const modifierProfil = async (donnees) => (await api.patch('/auth/moi', donnees)).data;
// Renvoie { message, token } : le nouveau jeton remplace l'ancien.
export const changerMotDePasse = async (donnees) => (await api.post('/auth/mot-de-passe', donnees)).data;
export const motDePasseOublie = async (donnees) => (await api.post('/auth/mot-de-passe-oublie', donnees)).data;
export const reinitialiser = async (donnees) => (await api.post('/auth/reinitialiser-mot-de-passe', donnees)).data;
