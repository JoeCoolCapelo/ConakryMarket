import api from './api';

// `config` (ex. { silencieux: true }) est transmis à axios : la page affiche elle-même les erreurs.
export const inscription = async (donnees, config) => (await api.post('/auth/inscription', donnees, config)).data;
export const connexion = async (identifiants, config) => (await api.post('/auth/connexion', identifiants, config)).data;
export const moi = async () => (await api.get('/auth/moi')).data;
export const modifierProfil = async (donnees) => (await api.patch('/auth/moi', donnees)).data;
// Renvoie { message, token } : le nouveau jeton remplace l'ancien.
export const changerMotDePasse = async (donnees) => (await api.post('/auth/mot-de-passe', donnees)).data;
export const motDePasseOublie = async (donnees, config) => (await api.post('/auth/mot-de-passe-oublie', donnees, config)).data;
export const reinitialiser = async (donnees, config) => (await api.post('/auth/reinitialiser-mot-de-passe', donnees, config)).data;
