import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import toast from 'react-hot-toast';
import api, { brancherStore } from '../services/api';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';

const echoue = (status, data = {}) => {
  api.defaults.adapter = (config) => Promise.reject({ config, response: { status, data, config } });
};

const placerLocation = (pathname) => {
  const assign = vi.fn();
  vi.stubGlobal('location', { pathname, search: '', assign, replace: assign });
  return assign;
};

describe('intercepteur api', () => {
  const adapterInitial = api.defaults.adapter;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token', 't');
    localStorage.setItem('utilisateur', '{"role":"marchand"}');
  });
  afterEach(() => {
    api.defaults.adapter = adapterInitial;
    vi.unstubAllGlobals();
  });

  it('401 : vide la session et redirige vers /connexion?retour=', async () => {
    const assign = placerLocation('/dashboard/produits');
    echoue(401, { code: 'NON_AUTHENTIFIE', message: 'Jeton invalide' });
    await expect(api.get('/marchand/boutique')).rejects.toBeDefined();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('utilisateur')).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Session expirée'), expect.anything());
    expect(assign).toHaveBeenCalledWith('/connexion?retour=/dashboard/produits');
  });

  it('401 avec jeton : le store Redux est aussi déconnecté', async () => {
    placerLocation('/b/boutique');
    const store = configureStore({
      reducer: { auth: authReducer },
      preloadedState: { auth: { token: 't', utilisateur: { role: 'marchand' }, boutique: null } },
    });
    brancherStore(store);
    echoue(401, { code: 'NON_AUTHENTIFIE' });
    await expect(api.get('/auth/moi')).rejects.toBeDefined();
    expect(store.getState().auth.token).toBeNull();
    expect(store.getState().auth.utilisateur).toBeNull();
    brancherStore(null);
  });

  it('401 sans jeton (identifiants faux) : la session stockée est conservée', async () => {
    placerLocation('/connexion');
    localStorage.removeItem('token');
    localStorage.setItem('token', 'autre');
    // Requête partie sans en-tête Authorization (cas d une session ouverte dans un autre onglet)
    api.defaults.adapter = (config) => {
      delete config.headers.Authorization;
      return Promise.reject({ config, response: { status: 401, data: { code: 'IDENTIFIANTS_INVALIDES' }, config } });
    };
    await expect(api.post('/auth/connexion', {})).rejects.toBeDefined();
    expect(localStorage.getItem('token')).toBe('autre');
    expect(localStorage.getItem('utilisateur')).not.toBeNull();
  });

  it('403 vitrine : toast avec le message de l\'API', async () => {
    placerLocation('/b/boutique');
    echoue(403, { code: 'BOUTIQUE_INDISPONIBLE', message: 'Cette boutique est indisponible.' });
    await expect(api.get('/vitrine/boutique/produits')).rejects.toBeDefined();
    expect(toast.error).toHaveBeenCalledWith('Cette boutique est indisponible.');
  });

  it('401 sur /connexion : pas de redirection ni de toast', async () => {
    const assign = placerLocation('/connexion');
    echoue(401, { code: 'IDENTIFIANTS_INVALIDES' });
    await expect(api.post('/auth/connexion', {})).rejects.toBeDefined();
    expect(assign).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('403 BOUTIQUE_SUSPENDUE : redirige vers /dashboard/abonnement', async () => {
    const assign = placerLocation('/dashboard/produits');
    echoue(403, { code: 'BOUTIQUE_SUSPENDUE' });
    await expect(api.get('/marchand/produits')).rejects.toBeDefined();
    expect(assign).toHaveBeenCalledWith('/dashboard/abonnement');
  });

  it('403 BOUTIQUE_BLOQUEE : redirige vers /dashboard/bloquee', async () => {
    const assign = placerLocation('/dashboard');
    echoue(403, { code: 'BOUTIQUE_BLOQUEE' });
    await expect(api.get('/marchand/produits')).rejects.toBeDefined();
    expect(assign).toHaveBeenCalledWith('/dashboard/bloquee');
  });

  it('sansRedirection : une boutique suspendue ou bloquée ne fait pas quitter la page (vitrine du propriétaire)', async () => {
    const assign = placerLocation('/b/chez-awa');
    echoue(403, { code: 'BOUTIQUE_SUSPENDUE' });
    await expect(api.get('/marchand/boutique', { silencieux: true, sansRedirection: true })).rejects.toBeDefined();
    echoue(403, { code: 'BOUTIQUE_BLOQUEE' });
    await expect(api.get('/marchand/boutique', { silencieux: true, sansRedirection: true })).rejects.toBeDefined();
    expect(assign).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('400 VALIDATION : pas de toast global', async () => {
    placerLocation('/dashboard/produits/nouveau');
    echoue(400, { code: 'VALIDATION', message: 'Données invalides', erreurs: [{ champ: 'body.nom', message: 'Requis' }] });
    await expect(api.post('/marchand/produits', {})).rejects.toBeDefined();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('409 : toast avec le message de l\'API', async () => {
    placerLocation('/dashboard/commandes/1');
    echoue(409, { code: 'STATUT_CONFLIT', message: 'Le statut a changé' });
    await expect(api.patch('/marchand/commandes/1/statut', {})).rejects.toBeDefined();
    expect(toast.error).toHaveBeenCalledWith('Le statut a changé');
  });

  it('409 avec silencieux : pas de toast', async () => {
    placerLocation('/dashboard/commandes/1');
    echoue(409, { code: 'STATUT_CONFLIT', message: 'Le statut a changé' });
    await expect(api.patch('/marchand/commandes/1/statut', {}, { silencieux: true })).rejects.toBeDefined();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('500 : toast générique', async () => {
    placerLocation('/');
    echoue(500, { message: 'boom' });
    await expect(api.get('/public/chiffres')).rejects.toBeDefined();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Erreur serveur'));
  });

  it('ajoute le jeton Bearer', async () => {
    let entete;
    api.defaults.adapter = (config) => {
      entete = config.headers.Authorization;
      return Promise.resolve({ status: 200, data: {}, headers: {}, config });
    };
    await api.get('/auth/moi');
    expect(entete).toBe('Bearer t');
  });

  it.each(['/auth/connexion', '/auth/inscription', '/auth/mot-de-passe-oublie', '/auth/reinitialiser-mot-de-passe'])(
    'POST %s part sans Authorization même avec un jeton stocké',
    async (chemin) => {
      let entete = 'non-appele';
      api.defaults.adapter = (config) => {
        entete = config.headers.Authorization;
        return Promise.resolve({ status: 200, data: {}, headers: {}, config });
      };
      await api.post(chemin, {});
      expect(entete).toBeUndefined();
    }
  );

  it('GET /auth/moi part avec Authorization', async () => {
    let entete;
    api.defaults.adapter = (config) => {
      entete = config.headers.Authorization;
      return Promise.resolve({ status: 200, data: {}, headers: {}, config });
    };
    await api.get('/auth/moi');
    expect(entete).toBe('Bearer t');
  });

  it('mauvais mot de passe sur /connexion : la session existante est conservée', async () => {
    placerLocation('/connexion');
    echoue(401, { code: 'IDENTIFIANTS_INVALIDES' });
    await expect(api.post('/auth/connexion', {})).rejects.toBeDefined();
    expect(localStorage.getItem('token')).toBe('t');
    expect(localStorage.getItem('utilisateur')).not.toBeNull();
  });
});
