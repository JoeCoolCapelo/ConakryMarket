import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiShoppingBag, FiPackage } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { useCart } from '../../hooks/useCart';
import { lienWhatsApp } from './BoutonWhatsApp';

// Onglet actif : icône posée sur une pastille teintée de la couleur de la boutique, icône et libellé
// dans sa version lisible sur fond clair (text-boutique). Onglets inactifs en gris.
const TEINTE_ACTIVE = { backgroundColor: 'color-mix(in srgb, var(--couleur-boutique, #EA580C) 14%, transparent)' };

const Onglet = ({ actif, icone, libelle, badge }) => (
  <>
    <span
      data-testid={actif ? 'onglet-actif-pastille' : undefined}
      className="relative flex items-center justify-center w-14 h-8 rounded-full transition-colors"
      style={actif ? TEINTE_ACTIVE : undefined}
    >
      {icone}
      {badge}
    </span>
    <span className="leading-none">{libelle}</span>
  </>
);

const classeOnglet = (actif) =>
  `flex-1 flex flex-col items-center justify-center gap-1 h-16 text-[11px] tracking-wide transition-colors ${actif ? 'font-semibold text-boutique' : 'font-medium text-stone-500 active:text-stone-800'}`;

// Barre d'onglets fixe en bas sur téléphone (masquée dès md) : Accueil, Produits, Panier, Commandes, WhatsApp.
// La recherche est dans l'en-tête (loupe en haut à droite).
const OngletsVitrine = ({ slug, whatsapp, nomBoutique }) => {
  const { pathname } = useLocation();
  const { count } = useCart(slug);
  const base = `/b/${slug}`;
  const lien = lienWhatsApp(whatsapp, nomBoutique);
  const sur = (chemin) => pathname === chemin || pathname.startsWith(`${chemin}/`);

  const accueil = pathname === base || pathname === `${base}/`;
  const surProduits = sur(`${base}/produits`);
  const surPanier = sur(`${base}/panier`);
  const surCommandes = sur(`${base}/commandes`) || sur(`${base}/suivi`);

  const badge = count > 0 && (
    <span className="absolute top-0 right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-boutique text-sur-boutique text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
      {count}
    </span>
  );

  return (
    <nav
      aria-label="Navigation de la boutique"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <div className="flex">
        <Link to={base} aria-current={accueil ? 'page' : undefined} className={classeOnglet(accueil)}>
          <Onglet actif={accueil} icone={<FiHome size={21} aria-hidden="true" />} libelle="Accueil" />
        </Link>
        <Link to={`${base}/produits`} aria-current={surProduits ? 'page' : undefined} className={classeOnglet(surProduits)}>
          <Onglet actif={surProduits} icone={<FiGrid size={21} aria-hidden="true" />} libelle="Produits" />
        </Link>
        <Link
          to={`${base}/panier`} aria-current={surPanier ? 'page' : undefined}
          aria-label={count > 0 ? `Panier, ${count} ${count > 1 ? 'articles' : 'article'}` : 'Panier'}
          className={classeOnglet(surPanier)}
        >
          <Onglet actif={surPanier} icone={<FiShoppingBag size={21} aria-hidden="true" />} libelle="Panier" badge={badge} />
        </Link>
        <Link to={`${base}/commandes`} aria-current={surCommandes ? 'page' : undefined} className={classeOnglet(surCommandes)}>
          <Onglet actif={surCommandes} icone={<FiPackage size={21} aria-hidden="true" />} libelle="Commandes" />
        </Link>
        {lien && (
          <a href={lien} target="_blank" rel="noopener noreferrer" className={classeOnglet(false)}>
            <Onglet actif={false} icone={<FaWhatsapp size={22} aria-hidden="true" className="text-[#25D366]" />} libelle="WhatsApp" />
          </a>
        )}
      </div>
    </nav>
  );
};

export default OngletsVitrine;
