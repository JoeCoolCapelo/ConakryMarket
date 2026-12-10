import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiShoppingBag } from 'react-icons/fi';
import CartItem from '../../components/CartItem';
import { useCart } from '../../hooks/useCart';
import { formatPrice } from '../../utils/formatPrice';

const Panier = () => {
  const { slug } = useParams();
  const { items, total } = useCart(slug);

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <FiShoppingBag size={48} className="mx-auto text-gray-300 mb-4" />
        <h1 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-2">Votre panier est vide</h1>
        <p className="text-gray-600 mb-6">Parcourez les produits de la boutique pour le remplir.</p>
        <Link to={`/b/${slug}/produits`} className="inline-block bg-boutique text-sur-boutique font-semibold px-8 py-3 rounded-full hover:opacity-90 transition-opacity">
          Voir les produits
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-6">Mon panier</h1>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-stone-100 shadow-sm px-6">
          {items.map((item) => <CartItem key={item.produit_id} item={item} />)}
        </div>
        <aside className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 h-fit">
          <div className="flex justify-between text-lg font-bold text-stone-900 mb-6">
            <span>Total</span>
            <span className="text-boutique">{formatPrice(total)}</span>
          </div>
          <Link to={`/b/${slug}/commande`} className="block text-center bg-boutique text-sur-boutique font-semibold py-3.5 rounded-full hover:opacity-90 transition-opacity">
            Commander
          </Link>
          <Link to={`/b/${slug}/produits`} className="block text-center text-sm text-gray-500 hover:text-boutique mt-4">
            Continuer mes achats
          </Link>
        </aside>
      </div>
    </div>
  );
};

export default Panier;
