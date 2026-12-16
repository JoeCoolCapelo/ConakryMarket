import React from 'react';
import { formatPrice } from '../utils/formatPrice';

// « 31 déc. » : date de fin de promo, format court français.
export const dateCourte = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

// Texte du badge : libellé de la promo (ou « -N % ») et date de fin.
export const texteBadgePromo = (promo) => `${promo.libelle || `-${promo.pourcentage} %`} · jusqu'au ${dateCourte(promo.fin)}`;

// Prix d'une formule pour une durée : prix réduit + prix normal barré si la promo s'applique à cette durée, sinon prix normal.
export const PrixFormule = ({ prix, prixPromo, classePrincipal, classeBarre = 'text-sm text-gray-400' }) => (
  prixPromo == null ? (
    <span className={classePrincipal}>{formatPrice(prix)}</span>
  ) : (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={classePrincipal}>{formatPrice(prixPromo)}</span>
      <span className={`${classeBarre} line-through`}>{formatPrice(prix)}</span>
    </span>
  )
);

export const BadgePromo = ({ promo, className = '' }) => (
  <span className={`inline-block rounded-full bg-red-600 text-white text-xs font-bold px-2.5 py-1 ${className}`}>{texteBadgePromo(promo)}</span>
);
