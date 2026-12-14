import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiHome } from 'react-icons/fi';

// Fine barre en haut de la vitrine, visible seulement par le propriétaire de la boutique :
// retour à sa gestion et à l'accueil ConakryMarket. Les clients ne la voient jamais.
const BarreProprietaire = () => (
  <div className="bg-accent-dark text-white text-sm font-sans">
    <div className="max-w-7xl mx-auto px-4 h-10 flex items-center justify-between gap-4">
      <Link to="/dashboard" className="flex items-center gap-2 font-semibold hover:text-primary-light transition-colors">
        <FiArrowLeft aria-hidden="true" /> Retour à ma gestion
      </Link>
      <span className="hidden sm:block text-gray-400">Vous voyez votre boutique comme vos clients.</span>
      <Link to="/" aria-label="Accueil ConakryMarket" className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors">
        <FiHome aria-hidden="true" /> <span className="hidden sm:inline">Accueil ConakryMarket</span><span className="sm:hidden">Accueil</span>
      </Link>
    </div>
  </div>
);

export default BarreProprietaire;
