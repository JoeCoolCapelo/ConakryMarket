import React from 'react';
import { Link } from 'react-router-dom';
import { useBoutique } from '../../hooks/useBoutique';

// Adresse inconnue à l'intérieur d'une boutique : on reste dans la boutique (jamais renvoyé vers la plateforme).
const PageIntrouvable = () => {
  const { slug, boutique } = useBoutique();
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-3">Page introuvable</h1>
      <p className="text-gray-600 mb-8">Cette page n'existe pas dans la boutique {boutique.nom}.</p>
      <Link to={`/b/${slug}`} className="inline-block bg-boutique text-sur-boutique font-semibold px-6 py-3 rounded-full">
        Retour à la boutique
      </Link>
    </div>
  );
};

export default PageIntrouvable;
