import api from './api';

export const formules = async () => (await api.get('/public/formules')).data;
export const contact = async () => (await api.get('/public/contact')).data;
export const chiffres = async () => (await api.get('/public/chiffres')).data;
