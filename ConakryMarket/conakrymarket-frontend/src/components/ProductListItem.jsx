import React from 'react';
import { Link } from 'react-router-dom';
import { FiStar, FiHeart } from 'react-icons/fi';
import { useFavorites } from '../hooks/useFavorites';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../utils/formatPrice';
import toast from 'react-hot-toast';

/**
 * Carte produit format liste horizontale, utilisée sur le catalogue mobile
 * (image miniature à gauche, infos à droite), à l'image de la maquette.
 */
const ProductListItem = ({ product }) => {
  const { isFavorite, toggle } = useFavorites();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const mainImage = product.images?.[0] || 'https://via.placeholder.com/150x150?text=Pas+d%27image';
  const inStock = product.stock > 0;

  const handleToggleFavorite = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.error('Veuillez vous connecter pour ajouter aux favoris');
      navigate('/connexion');
      return;
    }
    toggle(product);
  };

  return (
    <Link
      to={`/produit/${product.pid}`}
      className="flex items-center gap-3 bg-white rounded-2xl p-2.5 border border-gray-100 shadow-sm"
    >
      <div className="w-20 h-20 shrink-0 rounded-xl bg-gray-50 overflow-hidden">
        <img
          src={mainImage}
          alt={product.nom}
          className="w-full h-full object-contain p-1"
          onError={(e) => { e.target.src = 'https://via.placeholder.com/150x150?text=Pas+d%27image'; }}
        />
      </div>

      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-bold text-gray-800 line-clamp-1">{product.nom}</h3>
        <div className="flex items-center gap-1 mt-0.5">
          <FiStar size={12} className="text-yellow-400 fill-current" />
          <span className="text-xs font-semibold text-gray-600">{product.note_moyenne?.toFixed(1) || '0.0'}</span>
          <span className="text-gray-400 text-[11px]">({product.nombre_avis || 0} avis)</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-base font-black text-primary">{formatPrice(product.prix)}</span>
          <span className={`text-[11px] font-semibold ${inStock ? 'text-green-600' : 'text-red-500'}`}>
            {inStock ? 'En stock' : 'Rupture'}
          </span>
        </div>
      </div>

      <button
        onClick={handleToggleFavorite}
        className="shrink-0 w-8 h-8 flex items-center justify-center"
        aria-label="Favoris"
      >
        <FiHeart size={18} className={isFavorite(product.pid) ? 'text-primary fill-current' : 'text-gray-300'} />
      </button>
    </Link>
  );
};

export default ProductListItem;
