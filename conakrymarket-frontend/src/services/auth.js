import api from './api';

// `config` (ex. { silencieux: true }) est transmis à axios : la page affiche elle-même les erreurs.
export const inscription = async (donnees, config) => (await api.post('/auth/inscription', donnees, config)).data;
export const connexion = async (identifiants, config) => (await api.post('/auth/connexion', identifiants, config)).data;
export const moi = async () => (await api.get('/auth/moi')).data;
export const modifierProfil = async (donnees) => (await api.patch('/auth/moi', donnees)).data;
// Renvoie { message, token } : le nouveau jeton remplace l'ancien.
export const changerMotDePasse = async (donnees) => (await api.post('/auth/mot-de-passe', donnees)).data;
export const motDePasseOublie = async (donnees, config) => (await api.post('/auth/mot-de-passe-oublie', donnees, config)).data;
// Double authentification (admin).
export const preparer2fa = async (donnees, config) => (await api.post('/auth/2fa/preparer', donnees, config)).data;
export const activer2fa = async (donnees, config) => (await api.post('/auth/2fa/activer', donnees, config)).data;
export const verifier2fa = async (donnees, config) => (await api.post('/auth/2fa/verifier', donnees, config)).data;
export const codesSecours2fa = async (donnees, config) => (await api.post('/auth/2fa/codes-secours', donnees, config)).data;
export const desactiver2fa = async (donnees, config) => (await api.post('/auth/2fa/desactiver', donnees, config)).data;
export const confirmerEmail = async (donnees, config) => (await api.post('/auth/confirmer-email', donnees, config)).data;
export const renvoyerConfirmation = async (config) => (await api.post('/auth/renvoyer-confirmation', null, config)).data;
export const reinitialiser = async (donnees, config) => (await api.post('/auth/reinitialiser-mot-de-passe', donnees, config)).data;
