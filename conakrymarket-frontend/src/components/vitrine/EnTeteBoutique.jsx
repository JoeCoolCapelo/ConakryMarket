import React from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingCart } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { imageOptimisee } from '../../utils/imageCloudinary';

const EnTeteBoutique = ({ slug, boutique }) => {
  const { count } = useCart(slug);
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to={`/b/${slug}`} className="flex items-center gap-3 min-w-0">
          {boutique?.logo_url && (
            <img src={imageOptimisee(boutique.logo_url, 120)} alt="" className="w-10 h-10 rounded-full object-cover border border-gray-100" />
          )}
          <span className="text-xl font-black text-boutique truncate">{boutique?.nom || slug}</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm font-semibold text-gray-700">
          <Link to={`/b/${slug}/produits`} className="hover:text-boutique transition-colors">Produits</Link>
          <Link to={`/b/${slug}/panier`} className="relative flex items-center gap-1.5 hover:text-boutique transition-colors" aria-label="Panier">
            <FiShoppingCart size={20} />
            <span>Panier</span>
            {count > 0 && (
              <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-boutique text-white text-[11px] flex items-center justify-center">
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
