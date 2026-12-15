import api from './api';

export const formules = async () => (await api.get('/public/formules')).data;
export const contact = async () => (await api.get('/public/contact')).data;
export const pageLegale = async (page) => (await api.get(`/public/pages/${page}`)).data;
export const chiffres = async () => (await api.get('/public/chiffres')).data;
