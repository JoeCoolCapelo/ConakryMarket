import api from './api';

export const formules = async () => (await api.get('/public/formules')).data;
export const chiffres = async () => (await api.get('/public/chiffres')).data;
export const boutiquesVitrines = async () => (await api.get('/public/boutiques-vitrines')).data;
