import React from 'react';
import toast from 'react-hot-toast';
import { FiShare2 } from 'react-icons/fi';

// Copie (et partage, si le navigateur sait le faire) le lien public <origin>/b/<slug>.
const PartagerLien = ({ slug, nom, onPartage }) => {
  const lien = `${window.location.origin}/b/${slug}`;

  const partager = async () => {
    try {
      await navigator.clipboard.writeText(lien);
      toast.success('Lien copié dans le presse-papiers');
      onPartage?.();
    } catch {
      toast.error(`Copie impossible. Votre lien : ${lien}`);
      return;
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: nom || 'Ma boutique', text: nom ? `Découvrez ${nom}` : undefined, url: lien });
      } catch {
        // Partage annulé : le lien est déjà copié.
      }
    }
  };

  return (
    <button
      type="button"
      onClick={partager}
      aria-label="Copier / partager mon lien"
      className="inline-flex items-center gap-2 whitespace-nowrap bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors shadow-md shadow-primary/30"
    >
      <FiShare2 aria-hidden="true" /> <span className="sm:hidden">Partager</span><span className="hidden sm:inline">Copier / partager mon lien</span>
    </button>
  );
};

export default PartagerLien;
