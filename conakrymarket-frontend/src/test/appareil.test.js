import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import api from '../services/api';

// Capture les en-têtes envoyés sans appel réseau.
const capturer = () => {
  const envoyes = [];
  api.defaults.adapter = (config) => {
    envoyes.push(config.headers);
    return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config });
  };
  return envoyes;
};

describe('identifiant d’appareil (alerte « nouvel appareil »)', () => {
  const adapterInitial = api.defaults.adapter;
  beforeEach(() => localStorage.clear());
  afterEach(() => { api.defaults.adapter = adapterInitial; });

  it('créé une seule fois, gardé, et envoyé identique sur les routes d’authentification', async () => {
    const envoyes = capturer();
    await api.post('/auth/connexion', {});
    await api.post('/auth/2fa/verifier', {});
    const id = localStorage.getItem('cm_appareil');
    expect(id).toMatch(/^[A-Za-z0-9-]{8,100}$/);
    expect(envoyes[0]['X-Appareil']).toBe(id);
    expect(envoyes[1]['X-Appareil']).toBe(id);
  });

  it('réutilise l’identifiant existant ; n’est pas envoyé hors authentification', async () => {
    localStorage.setItem('cm_appareil', 'deja-la-123');
    const envoyes = capturer();
    await api.post('/auth/connexion', {});
    await api.get('/produits');
    expect(envoyes[0]['X-Appareil']).toBe('deja-la-123');
    expect(envoyes[1]['X-Appareil']).toBeUndefined();
  });
});
