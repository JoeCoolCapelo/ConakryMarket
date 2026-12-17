import axios from 'axios';
import toast from 'react-hot-toast';
import { deconnecte } from '../store/authSlice';

const api = axios.create({
  baseURL: '/api',
});

// Routes d'authentification publiques : jamais de jeton (un mauvais mot de passe ne doit pas toucher à la session ouverte).
const ROUTES_SANS_JETON = ['/auth/connexion', '/auth/inscription', '/auth/mot-de-passe-oublie', '/auth/reinitialiser-mot-de-passe'];

// Identifiant aléatoire de cet appareil (alerte « nouvel appareil ») : envoyé seulement aux routes d'authentification.
const CLE_APPAREIL = 'cm_appareil';
const nouvelIdentifiant = () => (crypto.randomUUID ? crypto.randomUUID()
  : Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, '0')).join(''));
function identifiantAppareil() {
  try {
    let id = localStorage.getItem(CLE_APPAREIL);
    if (!id) {
      id = nouvelIdentifiant();
      localStorage.setItem(CLE_APPAREIL, id);
    }
    return id;
  } catch {
    return null; // stockage indisponible (navigation privée stricte) : le serveur traite l'appareil comme inconnu
  }
}

api.interceptors.request.use((config) => {
  if (config.url?.startsWith('/auth/')) {
    const appareil = identifiantAppareil();
    if (appareil) config.headers['X-Appareil'] = appareil;
  }
  const token = localStorage.getItem('token');
  if (token && !ROUTES_SANS_JETON.includes(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Le store est branché au démarrage (main.jsx) : évite un import circulaire api <-> store.
let storeApp = null;
export const brancherStore = (store) => { storeApp = store; };

// Routes publiques : un 401 n'y déclenche ni toast ni redirection (ex. identifiants faux sur /connexion).
const estRoutePublique = (chemin) =>
  chemin === '/' ||
  ['/connexion', '/inscription', '/mot-de-passe-oublie', '/reinitialiser-mot-de-passe'].includes(chemin) ||
  chemin.startsWith('/reinitialiser-mot-de-passe/') ||
  chemin.startsWith('/b/');

const aller = (cible) => {
  if (window.location.pathname !== cible) window.location.replace(cible);
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response, config } = error;
    const silencieux = !!config?.silencieux;
    const sansRedirection = !!config?.sansRedirection;

    if (!response) {
      // Réseau, ou erreur levée avant l'envoi
      if (!silencieux) toast.error('Impossible de contacter le serveur. Vérifiez votre connexion internet.', { id: 'reseau' });
      return Promise.reject(error);
    }

    const { status, data } = response;
    const code = data?.code;

    if (status === 401) {
      // Seule une requête authentifiée prouve que la session est périmée : des identifiants faux sur /connexion
      // (401 sans jeton) ne doivent pas déconnecter une session ouverte. Redux est vidé avec le localStorage.
      if (config?.headers?.Authorization) {
        localStorage.removeItem('token');
        localStorage.removeItem('utilisateur');
        storeApp?.dispatch(deconnecte());
      }
      const chemin = window.location.pathname;
      if (!estRoutePublique(chemin)) {
        if (!silencieux) toast.error('Session expirée. Veuillez vous reconnecter.', { id: 'session-expiree' });
        window.location.assign(`/connexion?retour=${chemin}`);
      }
    } else if (status === 403 && code === 'BOUTIQUE_SUSPENDUE') {
      if (!sansRedirection) aller('/dashboard/abonnement');
    } else if (status === 403 && code === 'BOUTIQUE_BLOQUEE') {
      if (!sansRedirection) aller('/dashboard/bloquee');
    } else if (silencieux || (status === 400 && code === 'VALIDATION')) {
      // La page affiche elle-même l'erreur (erreurs[] champ par champ).
    } else if (status === 409 || status === 429) {
      toast.error(data?.message || 'Action impossible pour le moment.');
    } else if (status === 403) {
      // Le message de l'API est en français et destiné à l'utilisateur (ex. BOUTIQUE_INDISPONIBLE côté vitrine).
      toast.error(data?.message || "Vous n'avez pas la permission d'effectuer cette action.");
    } else if (status >= 500) {
      toast.error('Erreur serveur. Veuillez réessayer plus tard.');
    }

    return Promise.reject(error);
  }
);

export default api;
