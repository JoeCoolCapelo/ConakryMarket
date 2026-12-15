import React from 'react';
import { FiChevronLeft } from 'react-icons/fi';

// Classes d'un lien de barre latérale, pleine ou réduite (icône seule, centrée).
export const classeLien = (actif, reduite, danger = false) => [
  'relative w-full flex items-center rounded-xl text-sm font-semibold transition-colors',
  reduite ? 'justify-center h-11' : 'gap-3 px-3 py-2.5',
  actif
    ? 'bg-primary text-white shadow-md shadow-primary/30'
    : `text-gray-600 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-background-alt hover:text-primary'}`,
].join(' ');

// Libellé masqué visuellement quand la barre est réduite (toujours lu par les lecteurs d'écran).
export const Libelle = ({ reduite, children }) => <span className={reduite ? 'sr-only' : 'truncate'}>{children}</span>;

// Pastille ronde posée sur le bord droit de la barre (grand écran) : réduit ou agrandit le menu.
export const BoutonReduire = ({ reduite, onBasculer, idBarre }) => (
  <button
    type="button" onClick={onBasculer} aria-controls={idBarre} aria-expanded={!reduite}
    aria-label={reduite ? 'Agrandir le menu' : 'Réduire le menu'} title={reduite ? 'Agrandir le menu' : 'Réduire le menu'}
    className="hidden md:flex absolute top-7 -right-3.5 z-10 w-7 h-7 rounded-full bg-white border border-gray-200 shadow-sm items-center justify-center text-gray-500 hover:text-primary hover:border-primary/40 transition-colors"
  >
    <FiChevronLeft aria-hidden="true" size={16} className={`transition-transform duration-200 ${reduite ? 'rotate-180' : ''}`} />
  </button>
);

// Classes de l'<aside> : largeur pleine ou réduite sur grand écran, masquée sur téléphone (tiroir à part).
export const classeAside = (reduite) =>
  `hidden md:block relative ${reduite ? 'w-[76px]' : 'w-64'} transition-[width] duration-200 bg-white border-r border-gray-100 flex-shrink-0 sticky top-0 h-screen`;
