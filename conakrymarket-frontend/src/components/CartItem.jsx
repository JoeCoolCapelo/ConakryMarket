import React from 'react';
import { FiMinus, FiPlus, FiTrash2 } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { formatPrice } from '../utils/formatPrice';
import { imageOptimisee } from '../utils/imageCloudinary';
import { IMAGE_INDISPONIBLE } from '../utils/imageIndisponible';

const CartItem = ({ item }) => {
  const { slug } = useParams();
  const { changerQuantite, retirer } = useCart(slug);
  const lienProduit = `/b/${slug}/produits/${item.slug_produit}`;
  // Stock inconnu (ligne ajoutée depuis une carte) : pas de plafond côté panier, l'API tranche à la commande.
  const plafonne = typeof item.stock === 'number' && item.quantite >= item.stock;

  const handleIncrease = () => {
    if (!plafonne) changerQuantite(item.produit_id, item.quantite + 1);
  };

  const handleDecrease = () => {
    if (item.quantite > 1) changerQuantite(item.produit_id, item.quantite - 1);
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 py-6 border-b border-gray-100 last:border-0 group">
      <Link to={lienProduit} className="shrink-0">
        <img 
          src={imageOptimisee(item.image || item.images?.[0]) || IMAGE_INDISPONIBLE} 
          alt={item.nom} 
          className="w-24 h-24 object-cover rounded-xl border border-gray-200"
        />
      </Link>
      
      <div className="flex-1 flex flex-col justify-between w-full">
        <div className="flex justify-between items-start gap-4">
          <div>
            <Link to={lienProduit} className="text-lg font-semibold text-stone-900 hover:text-boutique transition-colors line-clamp-2">
              {item.nom}
            </Link>
            {item.categorie && <p className="text-sm text-gray-500 mt-1">{item.categorie}</p>}
          </div>
          <p className="font-bold text-lg text-stone-900 whitespace-nowrap">
            {formatPrice(item.prix)}
          </p>
        </div>
        
        <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-3 mt-4">
          <div className="flex items-center gap-3 bg-gray-50 rounded-full p-1 border border-stone-200">
            <button 
              onClick={handleDecrease}
              disabled={item.quantite <= 1}
              aria-label="Diminuer la quantité"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white hover:shadow-sm disabled:opacity-50 transition-all text-gray-600"
            >
              <FiMinus />
            </button>
            <span className="w-8 text-center font-medium text-gray-700">{item.quantite}</span>
            <button 
              onClick={handleIncrease}
              disabled={plafonne}
              aria-label="Augmenter la quantité"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white hover:shadow-sm disabled:opacity-50 transition-all text-gray-600"
            >
              <FiPlus />
            </button>
          </div>
          
          <div className="flex items-center gap-6">
            <p className="font-bold text-stone-900 whitespace-nowrap">
              Total: {formatPrice(item.prix * item.quantite)}
            </p>
            <button 
              onClick={() => retirer(item.produit_id)}
              className="text-gray-400 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50"
              title="Retirer"
            >
              <FiTrash2 size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartItem;
