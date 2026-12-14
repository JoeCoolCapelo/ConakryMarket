import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  FiHome, FiPackage, FiTag, FiShoppingBag, FiUsers, FiStar, FiSettings, FiCreditCard, FiUser, FiLogOut, FiExternalLink, FiArrowLeft,
} from 'react-icons/fi';

const LIENS = [
  { to: '/dashboard', texte: 'Tableau de bord', icone: FiHome, fin: true },
  { to: '/dashboard/produits', texte: 'Produits', icone: FiPackage },
  { to: '/dashboard/categories', texte: 'Catégories', icone: FiTag },
  { to: '/dashboard/commandes', texte: 'Commandes', icone: FiShoppingBag },
  { to: '/dashboard/clients', texte: 'Clients', icone: FiUsers },
  { to: '/dashboard/avis', texte: 'Avis', icone: FiStar },
  { to: '/dashboard/reglages', texte: 'Réglages', icone: FiSettings },
  { to: '/dashboard/abonnement', texte: 'Abonnement', icone: FiCreditCard },
  { to: '/dashboard/profil', texte: 'Profil', icone: FiUser },
];

const BarreLaterale = ({ nomBoutique, slug, nouvellesCommandes = 0, onNavigation, onDeconnexion }) => (
  <nav aria-label="Navigation du dashboard" className="flex flex-col h-full p-4">
    <div className="mb-6 px-2">
      <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Ma boutique</p>
      <p className="font-black text-accent-dark truncate">{nomBoutique || 'ConakryMarket'}</p>
    </div>
    <ul className="space-y-1 flex-1">
      {LIENS.map(({ to, texte, icone: Icone, fin }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={fin}
            onClick={onNavigation}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                isActive ? 'bg-primary text-white shadow-md shadow-primary/30' : 'text-gray-600 hover:bg-background-alt hover:text-primary'
              }`
            }
          >
            <Icone size={18} /> {texte}
            {to === '/dashboard/commandes' && nouvellesCommandes > 0 && (
              <span
                aria-label={`${nouvellesCommandes} nouvelle${nouvellesCommandes > 1 ? 's' : ''} commande${nouvellesCommandes > 1 ? 's' : ''}`}
                className="ml-auto min-w-[1.25rem] h-5 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center"
              >
                {nouvellesCommandes}
              </span>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
    <div className="pt-4 border-t border-gray-100 space-y-1">
      {slug && (
        <Link to={`/b/${slug}`} onClick={onNavigation} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-background-alt hover:text-primary">
          <FiExternalLink size={18} /> Voir ma boutique
        </Link>
      )}
      <Link to="/" onClick={onNavigation} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-background-alt hover:text-primary">
        <FiArrowLeft size={18} /> Accueil ConakryMarket
      </Link>
      <button type="button" onClick={onDeconnexion} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-red-50 hover:text-red-600">
        <FiLogOut size={18} /> Déconnexion
      </button>
    </div>
  </nav>
);

export default BarreLaterale;
