import React from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle } from 'react-icons/fi';

// Alerte de fin d'abonnement : `jours` vient de l'en-tête X-Abonnement-Alerte (jamais affiché si null).
const BandeauAlerte = ({ jours }) => {
  if (jours === null || jours === undefined) return null;
  return (
    <div role="alert" className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg shadow-sm flex items-start gap-3">
      <FiAlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
      <p className="text-sm text-yellow-800">
        Votre abonnement se termine dans {jours} jour{jours > 1 ? 's' : ''} —{' '}
        <Link to="/dashboard/abonnement" className="font-medium underline hover:text-yellow-600">Renouveler</Link>
      </p>
    </div>
  );
};

export default BandeauAlerte;
