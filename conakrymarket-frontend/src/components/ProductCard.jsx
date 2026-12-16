import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiPlus } from 'react-icons/fi';
import { useCart } from '../hooks/useCart';
import Prix from './vitrine/Prix';
import { imageOptimisee, srcsetOptimise } from '../utils/imageCloudinary';
import { IMAGE_INDISPONIBLE } from '../utils/imageIndisponible';
import toast from 'react-hot-toast';

const ProductCard = ({ product }) => {
  const { slug } = useParams();
  const { ajouter } = useCart(slug);
  // Les cartes de la liste donnent `en_stock` (booléen) ; la fiche produit donne aussi `stock`.
  const enStock = product.en_stock ?? product.stock > 0;
  const image = product.image || product.images?.[0];

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    ajouter({
      produit_id: product.id,
      slug_produit: product.slug,
      nom: product.nom,
      prix: product.prix_effectif ?? product.prix,
      image: image || null,
      quantite: 1,
    });
    toast.success('Ajouté au panier');
  };

  const mainImage = imageOptimisee(image) || IMAGE_INDISPONIBLE;

  return (
    <Link to={`/b/${slug}/produits/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-stone-100">
        <img
          src={mainImage}
          srcSet={srcsetOptimise(image, [300, 450, 600, 900])}
          sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
          alt={product.nom}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          onError={(e) => {
            // Une seule substitution : si le remplaçant échoue aussi, on ne relance pas l'événement en boucle.
            if (!e.currentTarget.src.endsWith(IMAGE_INDISPONIBLE)) e.currentTarget.src = IMAGE_INDISPONIBLE;
          }}
        />
        {!enStock && (
          <span className="absolute top-3 left-3 bg-white/90 text-stone-700 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full">
            Rupture de stock
          </span>
        )}
        {enStock && (
          <button
            type="button"
            onClick={handleAddToCart}
            aria-label={`Ajouter ${product.nom} au panier`}
            title="Ajouter au panier"
            className="absolute bottom-3 right-3 w-10 h-10 rounded-full flex items-center justify-center shadow-md transition duration-200 bg-boutique text-sur-boutique hover:scale-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-stone-900"
          >
            <FiPlus size={18} />
          </button>
        )}
      </div>
      <div className="pt-3">
        <h3 className="font-titre-vitrine text-base md:text-lg text-stone-900 line-clamp-2 leading-snug">{product.nom}</h3>
        <p className="mt-1"><Prix prix={product.prix} prixEffectif={product.prix_effectif} reduction={product.reduction} prixBarre={product.prix_barre} taille="carte" /></p>
        {product.note_moyenne > 0 && (
          <p className="mt-0.5 text-xs text-stone-500">
            ★ {product.note_moyenne.toFixed(1)}{(product.nb_avis ?? product.nombre_avis) > 0 && ` (${product.nb_avis ?? product.nombre_avis})`}
          </p>
        )}
      </div>
    </Link>
  );
};

export default ProductCard;
