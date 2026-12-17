import { useSelector, useDispatch } from 'react-redux';
import { connecte, deconnecte, jetonRenouvele, utilisateurMisAJour } from '../store/authSlice';
import * as authService from '../services/auth';

export const useAuth = () => {
  const { token, utilisateur, boutique } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const isAuthenticated = !!token;
  const isMarchand = utilisateur?.role === 'marchand';
  const isAdmin = utilisateur?.role === 'admin';

  // Le backend renvoie { token, user, boutique } ; le slice stocke `utilisateur`.
  const ouvrirSession = (data) => {
    dispatch(connecte({ token: data.token, utilisateur: data.user, boutique: data.boutique }));
    return data;
  };

  // Admin : la réponse ne contient qu'une étape 2FA ({ deux_facteurs, jeton_2fa }), la session s'ouvre après le code.
  const connexion = async (identifiants, config) => {
    const data = await authService.connexion(identifiants, config);
    return data.deux_facteurs ? data : ouvrirSession(data);
  };
  const inscription = async (donnees, config) => ouvrirSession(await authService.inscription(donnees, config));

  const modifierProfil = async (donnees) => {
    const data = await authService.modifierProfil(donnees);
    dispatch(utilisateurMisAJour(data.user));
    return data;
  };

  const changerMotDePasse = async (donnees) => {
    const data = await authService.changerMotDePasse(donnees);
    if (data.token) dispatch(jetonRenouvele(data.token));
    return data;
  };

  const mettreAJourUtilisateur = (user) => dispatch(utilisateurMisAJour(user));

  const deconnexion = () => dispatch(deconnecte());

  return {
    utilisateur,
    boutique,
    isAuthenticated,
    isMarchand,
    isAdmin,
    connexion,
    inscription,
    modifierProfil,
    changerMotDePasse,
    mettreAJourUtilisateur,
    ouvrirSession,
    deconnexion,
  };
};
