import React, { useCallback, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiSearch, FiShoppingCart, FiMessageCircle } from 'react-icons/fi';
import { useCart } from '../../hooks/useCart';
import { lienWhatsApp } from './BoutonWhatsApp';
import { ChampRecherche } from './PanneauRecherche';

// Onglet : icône + libellé. L'onglet actif garde un libellé sombre (lisible sur toute couleur de boutique)
// et son icône sort de la barre dans une bulle de la couleur de la boutique.
const classeOnglet = (actif) =>
  `relative flex-1 flex flex-col items-center justify-end gap-0.5 pt-2 pb-2 text-[11px] ${actif ? 'font-bold text-accent-dark' : 'font-medium text-stone-500'}`;

const Icone = ({ actif, children }) =>
  actif ? (
    <span
      data-testid="onglet-actif-bulle"
      className="absolute left-1/2 -top-6 -translate-x-1/2 w-12 h-12 rounded-full bg-boutique text-sur-boutique flex items-center justify-center shadow-lg shadow-black/20"
    >
      {children}
    </span>
  ) : (
    children
  );

// Fond blanc de la barre, avec une encoche arrondie au-dessus de l'onglet actif (masque CSS).
const RAYON_ENCOCHE = 30;
const styleFond = (encocheX) =>
  encocheX
    ? {
        '--encoche-x': encocheX,
        WebkitMaskImage: `radial-gradient(circle at var(--encoche-x) 0, transparent ${RAYON_ENCOCHE}px, #000 ${RAYON_ENCOCHE + 1}px)`,
        maskImage: `radial-gradient(circle at var(--encoche-x) 0, transparent ${RAYON_ENCOCHE}px, #000 ${RAYON_ENCOCHE + 1}px)`,
      }
    : {};

// Barre d'onglets fixe en bas sur téléphone (masquée dès md).
const OngletsVitrine = ({ slug, whatsapp, nomBoutique }) => {
  const { pathname } = useLocation();
  const { count } = useCart(slug);
  const [recherche, setRecherche] = useState(false);
  const fermerRecherche = useCallback(() => setRecherche(false), []);
  const base = `/b/${slug}`;
  const lien = lienWhatsApp(whatsapp, nomBoutique);
  const sur = (chemin) => pathname === chemin || pathname.startsWith(`${chemin}/`);

  const accueil = pathname === base || pathname === `${base}/`;
  const surProduits = sur(`${base}/produits`);
  const surPanier = sur(`${base}/panier`);

  // Ordre des onglets : Accueil, Produits, Rechercher (ouvre un panneau, jamais « actif »), Panier, WhatsApp.
  const nbOnglets = lien ? 5 : 4;
  const indexActif = [accueil, surProduits, false, surPanier].indexOf(true);
  // Pendant la recherche, la barre devient le champ : pas d'encoche.
  const encocheX = !recherche && indexActif >= 0 ? `${((indexActif + 0.5) * 100) / nbOnglets}%` : null;

  const badge = count > 0 && (
    <span
      className={`absolute -top-2 -right-3 min-w-[16px] h-4 px-1 rounded-full text-[10px] flex items-center justify-center ${surPanier ? 'bg-white text-stone-900 ring-1 ring-black/10' : 'bg-boutique text-sur-boutique'}`}
    >
      {count}
    </span>
  );

  return (
    <nav aria-label="Navigation de la boutique" className="md:hidden fixed bottom-0 inset-x-0 z-40">
      <div
        data-testid="fond-onglets"
        aria-hidden="true"
        className="absolute inset-0 bg-white rounded-t-3xl shadow-[0_-6px_24px_rgba(0,0,0,0.08)]"
        style={styleFond(encocheX)}
      />
      {recherche && (
        <div className="relative pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <ChampRecherche slug={slug} onFermer={fermerRecherche} compact />
        </div>
      )}
      <div className={`relative ${recherche ? 'hidden' : 'flex'} pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]`}>
        <Link to={base} aria-current={accueil ? 'page' : undefined} className={classeOnglet(accueil)}>
          <Icone actif={accueil}><FiHome size={20} /></Icone>
          {accueil && <span className="h-5" aria-hidden="true" />}
          <span>Accueil</span>
        </Link>
        <Link to={`${base}/produits`} aria-current={surProduits ? 'page' : undefined} className={classeOnglet(surProduits)}>
          <Icone actif={surProduits}><FiGrid size={20} /></Icone>
          {surProduits && <span className="h-5" aria-hidden="true" />}
          <span>Produits</span>
        </Link>
        <button type="button" onClick={() => setRecherche(true)} aria-haspopup="dialog" className={classeOnglet(false)}>
          <FiSearch size={20} aria-hidden="true" />
          <span>Rechercher</span>
        </button>
        <Link to={`${base}/panier`} aria-current={surPanier ? 'page' : undefined} aria-label={count > 0 ? `Panier, ${count} ${count > 1 ? 'articles' : 'article'}` : 'Panier'} className={classeOnglet(surPanier)}>
          <Icone actif={surPanier}>
            <span className="relative">
              <FiShoppingCart size={20} />
              {badge}
            </span>
          </Icone>
          {surPanier && <span className="h-5" aria-hidden="true" />}
          <span>Panier</span>
        </Link>
        {lien && (
          <a href={lien} target="_blank" rel="noopener noreferrer" className={classeOnglet(false)}>
            <FiMessageCircle size={20} /><span>WhatsApp</span>
          </a>
        )}
      </div>
    </nav>
  );
};

export default OngletsVitrine;
