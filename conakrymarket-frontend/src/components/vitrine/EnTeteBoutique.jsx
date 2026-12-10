import React from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingCart } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { imageOptimisee } from '../../utils/imageCloudinary';

// Nom centré (logo rond à sa gauche s'il existe) ; liens Produits et Panier à droite dès md.
const EnTeteBoutique = ({ slug, boutique }) => {
  const { count } = useCart(slug);
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <div className="max-w-7xl mx-auto px-4 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <span aria-hidden="true" />
        <Link to={`/b/${slug}`} className="font-titre-vitrine flex items-center justify-center gap-3 min-w-0 max-w-[70vw] md:max-w-[40vw]">
          {boutique?.logo_url && (
            <img src={imageOptimisee(boutique.logo_url, 120)} alt="" className="w-9 h-9 rounded-full object-cover border border-gray-100 shrink-0" />
          )}
          <span className="text-xl md:text-2xl font-semibold tracking-wide text-accent-dark truncate">{boutique?.nom || slug}</span>
        </Link>
        <nav className="hidden md:flex items-center justify-end gap-6 text-sm font-medium text-gray-700">
          <Link to={`/b/${slug}/produits`} className="hover:text-boutique transition-colors">Produits</Link>
          <Link to={`/b/${slug}/panier`} className="relative flex items-center gap-1.5 hover:text-boutique transition-colors" aria-label="Panier">
            <FiShoppingCart size={20} />
            <span>Panier</span>
            {count > 0 && (
              <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-boutique text-sur-boutique text-[11px] flex items-center justify-center">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
};

export default EnTeteBoutique;
