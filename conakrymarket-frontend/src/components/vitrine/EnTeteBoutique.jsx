import React, { useCallback, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiArrowLeft, FiSearch, FiShoppingCart } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { imageOptimisee } from '../../utils/imageCloudinary';
import PanneauRecherche from './PanneauRecherche';
import { dejaInstallee } from '../../utils/installation';

// Nom centré (logo rond à sa gauche s'il existe) ; liens Produits, Mes commandes et Panier à droite dès md.
// Recherche : « Rechercher » à gauche dès md, loupe ronde à droite sur téléphone.
// Dans l'application installée (pas de bouton retour du navigateur), une flèche à gauche ramène à « Mon espace ».
const EnTeteBoutique = ({ slug, boutique }) => {
  const { count } = useCart(slug);
  const { pathname } = useLocation();
  const sur = (chemin) => pathname === chemin || pathname.startsWith(`${chemin}/`);
  const surProduits = sur(`/b/${slug}/produits`);
  const surPanier = sur(`/b/${slug}/panier`);
  const surCommandes = sur(`/b/${slug}/commandes`);
  const [recherche, setRecherche] = useState(false);
  const fermerRecherche = useCallback(() => setRecherche(false), []);
  const [dansApplication] = useState(dejaInstallee);
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100 pt-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto px-4 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex items-center gap-4">
          {dansApplication && (
            <Link
              to="/app" aria-label="Retour à mes boutiques"
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-gray-800 hover:bg-gray-100 active:bg-gray-200 transition-colors"
            >
              <FiArrowLeft size={22} aria-hidden="true" />
            </Link>
          )}
          <button type="button" onClick={() => setRecherche(true)} aria-haspopup="dialog" className="hidden md:flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-boutique transition-colors">
            <FiSearch size={20} aria-hidden="true" /> <span>Rechercher</span>
          </button>
        </div>
        <Link to={`/b/${slug}`} className="font-titre-vitrine flex items-center justify-center gap-3 min-w-0 max-w-[70vw] md:max-w-[40vw]">
          {boutique?.logo_url && (
            <img src={imageOptimisee(boutique.logo_url, 120)} alt="" className="w-9 h-9 rounded-full object-cover border border-gray-100 shrink-0" />
          )}
          <span className="text-xl md:text-2xl font-semibold tracking-wide text-accent-dark truncate">{boutique?.nom || slug}</span>
        </Link>
        <div className="flex justify-end md:hidden">
          <button
            type="button" onClick={() => setRecherche(true)} aria-haspopup="dialog" aria-label="Rechercher"
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-gray-800 hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            <FiSearch size={21} aria-hidden="true" />
          </button>
        </div>
        <nav className="hidden md:flex items-center justify-end gap-6 text-sm font-medium text-gray-700">
          <Link to={`/b/${slug}/produits`} aria-current={surProduits ? 'page' : undefined} className="hover:text-boutique transition-colors">Produits</Link>
          <Link to={`/b/${slug}/commandes`} aria-current={surCommandes ? 'page' : undefined} className="hover:text-boutique transition-colors">Mes commandes</Link>
          <Link to={`/b/${slug}/panier`} aria-current={surPanier ? 'page' : undefined} className="relative flex items-center gap-1.5 hover:text-boutique transition-colors" aria-label={count > 0 ? `Panier, ${count} ${count > 1 ? 'articles' : 'article'}` : 'Panier'}>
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
      <PanneauRecherche slug={slug} ouvert={recherche} onFermer={fermerRecherche} />
    </header>
  );
};

export default EnTeteBoutique;
