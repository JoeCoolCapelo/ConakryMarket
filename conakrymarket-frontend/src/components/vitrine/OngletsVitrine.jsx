import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiShoppingCart, FiMessageCircle } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { lienWhatsApp } from './BoutonWhatsApp';

// Onglet actif : texte sombre (lisible sur toute couleur de boutique) + liseré de la couleur de la boutique.
const classeOnglet = (actif) =>
  `relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${actif ? 'font-bold text-accent-dark' : 'font-medium text-stone-500'}`;

const Liseret = ({ actif }) => (actif ? <span data-testid="onglet-actif-liseret" className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-boutique" /> : null);

// Barre d'onglets fixe en bas sur téléphone (masquée dès md).
const OngletsVitrine = ({ slug, whatsapp, nomBoutique }) => {
  const { pathname } = useLocation();
  const { count } = useCart(slug);
  const base = `/b/${slug}`;
  const lien = lienWhatsApp(whatsapp, nomBoutique);
  const sur = (chemin) => pathname === chemin || pathname.startsWith(`${chemin}/`);

  const accueil = pathname === base || pathname === `${base}/`;
  const surProduits = sur(`${base}/produits`);
  const surPanier = sur(`${base}/panier`);

  return (
    <nav aria-label="Navigation de la boutique" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-100 flex pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <Link to={base} aria-current={accueil ? 'page' : undefined} className={classeOnglet(accueil)}>
        <Liseret actif={accueil} />
        <FiHome size={20} /><span>Accueil</span>
      </Link>
      <Link to={`${base}/produits`} aria-current={surProduits ? 'page' : undefined} className={classeOnglet(surProduits)}>
        <Liseret actif={surProduits} />
        <FiGrid size={20} /><span>Produits</span>
      </Link>
      <Link to={`${base}/panier`} aria-current={surPanier ? 'page' : undefined} aria-label={count > 0 ? `Panier, ${count} ${count > 1 ? 'articles' : 'article'}` : 'Panier'} className={classeOnglet(surPanier)}>
        <Liseret actif={surPanier} />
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
      {lien && (
        <a href={lien} target="_blank" rel="noopener noreferrer" className={classeOnglet(false)}>
          <FiMessageCircle size={20} /><span>WhatsApp</span>
        </a>
      )}
    </nav>
  );
};

export default OngletsVitrine;
