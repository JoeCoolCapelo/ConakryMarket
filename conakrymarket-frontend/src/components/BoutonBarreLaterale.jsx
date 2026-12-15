import React from 'react';
import { FiSidebar } from 'react-icons/fi';

// Grand écran seulement : cache ou affiche la barre latérale (sur téléphone, le bouton menu la remplace).
const BoutonBarreLaterale = ({ visible, onBasculer, idBarre }) => (
  <button
    type="button" onClick={onBasculer} aria-controls={idBarre} aria-expanded={visible}
    aria-label={visible ? 'Masquer le menu latéral' : 'Afficher le menu latéral'}
    title={visible ? 'Masquer le menu latéral' : 'Afficher le menu latéral'}
    className="hidden md:flex p-2 rounded-xl text-gray-600 hover:bg-background-alt hover:text-primary transition-colors"
  >
    <FiSidebar aria-hidden="true" size={20} />
  </button>
);

export default BoutonBarreLaterale;
