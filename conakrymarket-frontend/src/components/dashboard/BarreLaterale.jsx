import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  FiHome, FiPackage, FiTag, FiShoppingBag, FiUsers, FiStar, FiSettings, FiCreditCard, FiPercent, FiLogOut, FiExternalLink, FiArrowLeft,
} from 'react-icons/fi';
import { classeLien, Libelle } from '../BarreReduite';

const LIENS = [
  { to: '/dashboard', texte: 'Tableau de bord', icone: FiHome, fin: true },
  { to: '/dashboard/produits', texte: 'Produits', icone: FiPackage },
  { to: '/dashboard/categories', texte: 'Catégories', icone: FiTag },
  { to: '/dashboard/promotions', texte: 'Promotions', icone: FiPercent },
  { to: '/dashboard/commandes', texte: 'Commandes', icone: FiShoppingBag },
  { to: '/dashboard/clients', texte: 'Clients', icone: FiUsers },
  { to: '/dashboard/avis', texte: 'Avis', icone: FiStar },
  { to: '/dashboard/reglages', texte: 'Réglages', icone: FiSettings },
  { to: '/dashboard/abonnement', texte: 'Abonnement', icone: FiCreditCard },
];

// `reduite` : icônes seules (libellés lus par les lecteurs d'écran et affichés en info-bulle).
const BarreLaterale = ({ nomBoutique, slug, nouvellesCommandes = 0, onNavigation, onDeconnexion, reduite = false }) => {
  const nom = nomBoutique || 'ConakryMarket';
  const libelleBadge = `${nouvellesCommandes} nouvelle${nouvellesCommandes > 1 ? 's' : ''} commande${nouvellesCommandes > 1 ? 's' : ''}`;
  return (
    <nav aria-label="Navigation du dashboard" className={`flex flex-col h-full ${reduite ? 'px-3 py-4' : 'p-4'}`}>
      <div className={`mb-6 ${reduite ? 'flex justify-center' : 'px-2'}`}>
        {reduite ? (
          <span title={nom} aria-label={nom} className="w-10 h-10 rounded-xl bg-accent-dark text-white font-black flex items-center justify-center">
            {nom.trim().charAt(0).toUpperCase()}
          </span>
        ) : (
          <>
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Ma boutique</p>
            <p className="font-black text-accent-dark truncate">{nom}</p>
          </>
        )}
      </div>
      <ul className="space-y-1 flex-1">
        {LIENS.map(({ to, texte, icone: Icone, fin }) => (
          <li key={to}>
            <NavLink to={to} end={fin} onClick={onNavigation} title={reduite ? texte : undefined} className={({ isActive }) => classeLien(isActive, reduite)}>
              <Icone size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>{texte}</Libelle>
              {to === '/dashboard/commandes' && nouvellesCommandes > 0 && (
                <span
                  aria-label={libelleBadge}
                  className={reduite
                    ? 'absolute top-1 right-1 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white'
                    : 'ml-auto min-w-[1.25rem] h-5 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center'}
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
          <Link to={`/b/${slug}`} onClick={onNavigation} title={reduite ? 'Voir ma boutique' : undefined} className={classeLien(false, reduite)}>
            <FiExternalLink size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>Voir ma boutique</Libelle>
          </Link>
        )}
        <Link to="/" onClick={onNavigation} title={reduite ? 'Accueil ConakryMarket' : undefined} className={classeLien(false, reduite)}>
          <FiArrowLeft size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>Accueil ConakryMarket</Libelle>
        </Link>
        <button type="button" onClick={onDeconnexion} title={reduite ? 'Déconnexion' : undefined} className={classeLien(false, reduite, true)}>
          <FiLogOut size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>Déconnexion</Libelle>
        </button>
      </div>
    </nav>
  );
};

export default BarreLaterale;
