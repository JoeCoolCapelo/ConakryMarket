import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';

// Fine barre en haut de la vitrine, visible seulement par le propriétaire de la boutique : retour à sa gestion.
// Pas de lien vers la plateforme : dans la vitrine, client comme vendeur ne voient que cette boutique.
const BarreProprietaire = () => (
  <div className="bg-accent-dark text-white text-sm font-sans">
    <div className="max-w-7xl mx-auto px-4 h-10 flex items-center justify-between sm:justify-start sm:gap-6 gap-4">
      <Link to="/dashboard" className="flex items-center gap-2 font-semibold hover:text-primary-light transition-colors">
        <FiArrowLeft aria-hidden="true" /> Retour à ma gestion
      </Link>
      {/* Rassure le vendeur : ses clients ne voient jamais cette barre (elle dépend de sa connexion). */}
      <span className="text-gray-400 text-xs sm:text-sm">
        <span className="sm:hidden">Visible par vous seul</span>
        <span className="hidden sm:inline">Vous seul voyez cette barre : vos clients voient la boutique sans elle.</span>
      </span>
    </div>
  </div>
);

export default BarreProprietaire;
