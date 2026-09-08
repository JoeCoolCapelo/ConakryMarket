import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiHome, FiGrid, FiHeart, FiPackage, FiUser } from 'react-icons/fi';

/**
 * Barre de navigation fixe en bas de l'écran, visible uniquement sur mobile (< md).
 * Reproduit le comportement d'une tab bar native (type iOS/Android).
 */
const BottomNav = () => {
  const { isAuthenticated } = useSelector((state) => state.auth);

  const tabs = [
    { to: '/', label: 'Accueil', icon: FiHome, end: true },
    { to: '/catalogue', label: 'Catégories', icon: FiGrid },
    { to: '/favoris', label: 'Favoris', icon: FiHeart },
    {
      to: isAuthenticated ? '/mes-commandes' : '/connexion',
      label: 'Commandes',
      icon: FiPackage,
    },
    {
      to: isAuthenticated ? '/profil' : '/connexion',
      label: 'Compte',
      icon: FiUser,
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 pb-[env(safe-area-inset-bottom)]"
      aria-label="Navigation principale mobile"
    >
      <div className="grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-primary' : 'text-gray-400'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={20} className={isActive ? 'scale-110' : ''} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
