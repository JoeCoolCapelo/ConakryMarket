import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiShoppingCart, FiMessageCircle } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { versInternational } from './BoutonWhatsApp';

const classeOnglet = (actif) =>
  `relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${actif ? 'text-boutique' : 'text-stone-500'}`;

// Barre d'onglets fixe en bas sur téléphone (masquée dès md).
const OngletsVitrine = ({ slug, whatsapp, nomBoutique }) => {
  const { pathname } = useLocation();
  const { count } = useCart(slug);
  const base = `/b/${slug}`;
  const cible = versInternational(whatsapp);
  const message = encodeURIComponent(`Bonjour, j'ai une question${nomBoutique ? ` sur ${nomBoutique}` : ''}.`);
  const sur = (chemin) => pathname === chemin || pathname.startsWith(`${chemin}/`);

  return (
    <nav aria-label="Navigation de la boutique" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-100 flex">
      <Link to={base} className={classeOnglet(pathname === base || pathname === `${base}/`)}>
        <FiHome size={20} /><span>Accueil</span>
      </Link>
      <Link to={`${base}/produits`} className={classeOnglet(sur(`${base}/produits`))}>
        <FiGrid size={20} /><span>Produits</span>
      </Link>
      <Link to={`${base}/panier`} className={classeOnglet(sur(`${base}/panier`))}>
        <span className="relative">
          <FiShoppingCart size={20} />
          {count > 0 && (
            <span className="absolute -top-2 -right-3 min-w-[16px] h-4 px-1 rounded-full bg-boutique text-sur-boutique text-[10px] flex items-center justify-center">
              {count}
            </span>
          )}
        </span>
        <span>Panier</span>
      </Link>
      {cible && (
        <a href={`https://wa.me/${cible}?text=${message}`} target="_blank" rel="noopener noreferrer" className={classeOnglet(false)}>
          <FiMessageCircle size={20} /><span>WhatsApp</span>
        </a>
      )}
    </nav>
  );
};

export default OngletsVitrine;
