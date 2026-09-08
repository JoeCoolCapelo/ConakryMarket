import React from 'react';
import { Link } from 'react-router-dom';
import { FiHeart, FiArrowRight, FiTrash2 } from 'react-icons/fi';
import { useFavorites } from '../hooks/useFavorites';
import ProductCard from '../components/ProductCard';

const Favorites = () => {
  const { items, count, clear } = useFavorites();

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl p-12 shadow-sm border border-gray-100 flex flex-col items-center">
          <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-6">
            <FiHeart size={48} />
          </div>
          <h2 className="text-3xl font-bold text-accent-dark mb-4">Aucun favori pour le moment</h2>
          <p className="text-gray-500 mb-8 max-w-md">
            Ajoutez des produits à vos favoris en cliquant sur le cœur pour les retrouver ici facilement.
          </p>
          <Link
            to="/catalogue"
            className="bg-primary hover:bg-primary-dark text-white px-8 py-4 rounded-full font-bold text-lg transition-all shadow-lg shadow-primary/30 flex items-center gap-2"
          >
            Découvrir nos produits <FiArrowRight />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
      <div className="flex items-center justify-between mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-black text-accent-dark">
          Mes Favoris <span className="text-gray-400 font-medium text-lg">({count})</span>
        </h1>
        <button
          onClick={clear}
          className="flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-red-500 transition-colors"
        >
          <FiTrash2 size={16} />
          <span className="hidden sm:inline">Tout retirer</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {items.map((product) => (
          <ProductCard key={product.pid} product={product} />
        ))}
      </div>
    </div>
  );
};

export default Favorites;
