import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

export const espaceDuRole = (role) => (role === 'admin' ? '/admin' : '/dashboard');

// `retour` n'est suivi que s'il appartient à l'espace du rôle (jamais de redirection vers un autre site).
export const cibleApresConnexion = (retour, role) => {
  const espace = espaceDuRole(role);
  if (typeof retour === 'string' && (retour === espace || retour.startsWith(`${espace}/`))) return retour;
  return espace;
};

const Garde = ({ role, children }) => {
  const { token, utilisateur } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!token || !utilisateur) {
    const retour = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/connexion?retour=${retour}`} replace />;
  }
  if (utilisateur.role !== role) {
    return <Navigate to={espaceDuRole(utilisateur.role)} replace />;
  }
  return children;
};

export const RouteMarchand = ({ children }) => <Garde role="marchand">{children}</Garde>;
export const RouteAdmin = ({ children }) => <Garde role="admin">{children}</Garde>;
