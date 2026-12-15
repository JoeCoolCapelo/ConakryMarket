import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiChevronDown, FiLogOut, FiUser } from 'react-icons/fi';

// « Awa Camara » -> « AC » ; un seul mot -> sa première lettre.
export const initiales = (nom) => {
  const mots = String(nom || '').trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return '?';
  return (mots.length === 1 ? mots[0][0] : `${mots[0][0]}${mots[mots.length - 1][0]}`).toUpperCase();
};

// Menu Profil de l'en-tête des espaces vendeur et admin : initiales, nom, puis « Mon profil » et « Déconnexion ».
// Se ferme au clic à l'extérieur, avec Échap et au changement de page.
const MenuProfil = ({ lienProfil, onDeconnexion }) => {
  const utilisateur = useSelector((state) => state.auth.utilisateur);
  const [ouvert, setOuvert] = useState(false);
  const conteneur = useRef(null);
  const bouton = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => { setOuvert(false); }, [pathname]);

  useEffect(() => {
    if (!ouvert) return undefined;
    const clic = (e) => { if (!conteneur.current?.contains(e.target)) setOuvert(false); };
    const touche = (e) => {
      if (e.key === 'Escape') {
        setOuvert(false);
        bouton.current?.focus();
      }
    };
    document.addEventListener('mousedown', clic);
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('mousedown', clic);
      document.removeEventListener('keydown', touche);
    };
  }, [ouvert]);

  const nom = utilisateur?.nom || 'Mon compte';
  const entree = 'w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold transition-colors';

  return (
    <div ref={conteneur} className="relative">
      <button
        ref={bouton} type="button" onClick={() => setOuvert((o) => !o)}
        aria-haspopup="menu" aria-expanded={ouvert} aria-label={`Profil de ${nom}`}
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-background-alt transition-colors"
      >
        <span aria-hidden="true" className="w-9 h-9 rounded-full bg-primary text-white text-sm font-black flex items-center justify-center">
          {initiales(utilisateur?.nom)}
        </span>
        <span className="hidden sm:block max-w-[10rem] truncate text-sm font-semibold text-gray-700">{nom}</span>
        <FiChevronDown aria-hidden="true" size={16} className={`text-gray-400 transition-transform ${ouvert ? 'rotate-180' : ''}`} />
      </button>
      {ouvert && (
        <div role="menu" aria-label="Menu du profil" className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-gray-100 shadow-xl shadow-black/5 py-2 z-50">
          <div className="px-4 pt-1 pb-3 mb-1 border-b border-gray-100">
            <p className="text-sm font-bold text-accent-dark truncate">{nom}</p>
            {utilisateur?.email && <p className="text-xs text-gray-500 truncate">{utilisateur.email}</p>}
          </div>
          <Link role="menuitem" to={lienProfil} className={`${entree} text-gray-700 hover:bg-background-alt hover:text-primary`}>
            <FiUser aria-hidden="true" size={17} /> Mon profil
          </Link>
          <button role="menuitem" type="button" onClick={onDeconnexion} className={`${entree} text-gray-700 hover:bg-red-50 hover:text-red-600`}>
            <FiLogOut aria-hidden="true" size={17} /> Déconnexion
          </button>
        </div>
      )}
    </div>
  );
};

export default MenuProfil;
