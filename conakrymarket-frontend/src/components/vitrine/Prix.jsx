import React from 'react';
import { formatPrice } from '../../utils/formatPrice';

const TAILLES = {
  carte: { principal: 'text-sm font-semibold text-boutique', barre: 'text-xs text-stone-400', badge: 'text-[10px] px-1.5 py-0.5' },
  fiche: { principal: 'text-3xl font-black text-boutique', barre: 'text-lg text-gray-400', badge: 'text-sm px-2 py-0.5' },
};

// Prix d'un produit : avec une réduction, prix réduit + prix normal barré + badge ; sinon prix (et prix_barre s'il existe).
const Prix = ({ prix, prixEffectif, reduction, prixBarre, taille = 'carte' }) => {
  const t = TAILLES[taille] || TAILLES.carte;
  if (reduction) {
    return (
      <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={t.principal}>{formatPrice(prixEffectif)}</span>
        <span className={`${t.barre} line-through`}>{formatPrice(prix)}</span>
        <span className={`${t.badge} rounded-full bg-red-600 text-white font-bold`}>-{reduction.pourcentage} %</span>
      </span>
    );
  }
  const normal = taille === 'fiche' ? 'text-3xl font-black text-boutique' : 'text-sm text-stone-500';
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={normal}>{formatPrice(prix)}</span>
      {prixBarre > prix && <span className={`${t.barre} line-through`}>{formatPrice(prixBarre)}</span>}
    </span>
  );
};

export default Prix;
