import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const MINUTE = 60_000;

// Temps restant avant `fin`, en français : « Plus que 3 j 4 h », « Plus que 5 h 12 min », « Plus que 40 min ».
export function tempsRestant(fin, maintenant) {
  const minutes = Math.max(1, Math.floor((fin.getTime() - maintenant.getTime()) / MINUTE));
  const j = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const min = minutes % 60;
  if (j > 0) return `Plus que ${j} j ${h} h`;
  if (h > 0) return `Plus que ${h} h ${min} min`;
  return `Plus que ${min} min`;
}

const libellePortee = (promotion) => {
  if (promotion.portee === 'categorie' && promotion.categorie) return `sur la catégorie ${promotion.categorie.nom}`;
  if (promotion.portee === 'produits') return 'sur une sélection de produits';
  return 'sur toute la boutique';
};

const lienPromo = (slug, promotion) => (
  promotion.portee === 'categorie' && promotion.categorie
    ? `/b/${slug}/produits?categorie=${encodeURIComponent(promotion.categorie.slug)}`
    : `/b/${slug}/produits?promo=1`
);

// Bandeau de la promo active, avec compte à rebours (rafraîchi chaque minute).
// `maintenant` fixe l'heure de départ (sinon l'heure réelle) ; `apercu` remplace le lien par un faux bouton (tableau de bord).
const BandeauPromo = ({ promotion, slug, maintenant, apercu = false }) => {
  const [now, setNow] = useState(() => maintenant || new Date());

  useEffect(() => {
    if (!promotion) return undefined;
    const minuteur = setInterval(() => setNow(new Date()), MINUTE);
    return () => clearInterval(minuteur);
  }, [promotion]);

  if (!promotion) return null;
  const fin = new Date(promotion.fin);
  if (Number.isNaN(fin.getTime()) || fin <= now) return null;

  const classeBouton = 'shrink-0 inline-block bg-white text-stone-900 font-semibold text-sm px-5 py-2 rounded-full';
  return (
    <section
      aria-label="Promotion en cours"
      className="bandeau-promo bg-boutique text-sur-boutique relative overflow-hidden motion-safe:animate-bandeau-entree"
    >
      <div className="relative max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-titre-vitrine text-xl md:text-2xl">{promotion.titre}</span>
            <span className="font-bold text-lg">-{promotion.pourcentage} %</span>
          </p>
          <p className="text-sm opacity-90">
            <span>{libellePortee(promotion)}</span>
            <span aria-hidden="true"> · </span>
            <span>{tempsRestant(fin, now)}</span>
          </p>
        </div>
        {apercu
          ? <span className={classeBouton}>Voir les produits en promo</span>
          : <Link to={lienPromo(slug, promotion)} className={`${classeBouton} hover:bg-stone-100 transition-colors`}>Voir les produits en promo</Link>}
      </div>
    </section>
  );
};

export default BandeauPromo;
