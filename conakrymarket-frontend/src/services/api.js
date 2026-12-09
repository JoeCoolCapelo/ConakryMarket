import axios from 'axios';
import toast from 'react-hot-toast';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Routes publiques : un 401 n'y déclenche ni toast ni redirection (ex. identifiants faux sur /connexion).
const estRoutePublique = (chemin) =>
  chemin === '/' ||
  ['/connexion', '/inscription', '/mot-de-passe-oublie'].includes(chemin) ||
  chemin.startsWith('/reinitialiser-mot-de-passe/') ||
  chemin.startsWith('/b/');

const aller = (cible) => {
  if (window.location.pathname !== cible) window.location.assign(cible);
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response, config } = error;
    const silencieux = !!config?.silencieux;

    if (!response) {
      // Réseau, ou erreur levée avant l'envoi
      if (!silencieux) toast.error('Impossible de contacter le serveur. Vérifiez votre connexion internet.', { id: 'reseau' });
      return Promise.reject(error);
    }

    const { status, data } = response;
    const code = data?.code;

    if (status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('utilisateur');
      const chemin = window.location.pathname;
      if (!estRoutePublique(chemin)) {
        if (!silencieux) toast.error('Session expirée. Veuillez vous reconnecter.', { id: 'session-expiree' });
        window.location.assign(`/connexion?retour=${chemin}`);
      }
    } else if (status === 403 && code === 'BOUTIQUE_SUSPENDUE') {
      aller('/dashboard/abonnement');
    } else if (status === 403 && code === 'BOUTIQUE_BLOQUEE') {
      aller('/dashboard/bloquee');
    } else if (silencieux || (status === 400 && code === 'VALIDATION')) {
      // La page affiche elle-même l'erreur (erreurs[] champ par champ).
    } else if (status === 409 || status === 429) {
      toast.error(data?.message || 'Action impossible pour le moment.');
    } else if (status === 403) {
      toast.error("Vous n'avez pas la permission d'effectuer cette action.");
    } else if (status >= 500) {
      toast.error('Erreur serveur. Veuillez réessayer plus tard.');
    }

    return Promise.reject(error);
  }
);

export default api;
