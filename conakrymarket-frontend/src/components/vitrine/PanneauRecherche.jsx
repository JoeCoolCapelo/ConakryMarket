import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiSearch, FiX } from 'react-icons/fi';

// Panneau de recherche de la vitrine, ouvert par l'onglet « Rechercher » (téléphone) ou la loupe de l'en-tête.
// Rendu hors de l'en-tête (son flou d'arrière-plan piégerait la position fixe), mais dans le conteneur de la
// vitrine, qui porte la couleur de la boutique.
// Envoie vers la page Produits de la boutique, filtrée par ?q= (même recherche que sur la page Produits).
const PanneauRecherche = ({ slug, ouvert, onFermer }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [texte, setTexte] = useState('');
  const champ = useRef(null);

  useEffect(() => {
    if (!ouvert) return undefined;
    setTexte(params.get('q') || '');
    champ.current?.focus();
    const touche = (e) => { if (e.key === 'Escape') onFermer(); };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  if (!ouvert) return null;

  const chercher = (e) => {
    e.preventDefault();
    const q = texte.trim();
    navigate(q ? `/b/${slug}/produits?q=${encodeURIComponent(q)}` : `/b/${slug}/produits`);
    onFermer();
  };

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Rechercher dans la boutique">
      <button type="button" aria-label="Fermer la recherche" tabIndex={-1} onClick={onFermer} className="absolute inset-0 bg-black/40 cursor-default" />
      <div className="relative bg-white shadow-xl pt-[env(safe-area-inset-top)]">
        <form role="search" onSubmit={chercher} className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="relative flex-1">
            <FiSearch aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
            <input
              ref={champ} type="search" enterKeyHint="search" aria-label="Rechercher un produit" placeholder="Robe, sac, chaussures…"
              value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={100}
              className="w-full rounded-full border border-stone-200 bg-stone-50 pl-11 pr-4 py-3 text-base focus:outline-none focus:border-boutique focus:ring-2 focus:ring-black/5"
            />
          </div>
          <button type="submit" className="rounded-full bg-boutique text-sur-boutique px-5 py-3 text-sm font-semibold">Rechercher</button>
          <button type="button" onClick={onFermer} aria-label="Fermer" className="p-2 text-stone-500 hover:text-stone-900">
            <FiX size={22} />
          </button>
        </form>
      </div>
    </div>,
    document.querySelector('[data-vitrine]') || document.body,
  );
};

export default PanneauRecherche;
