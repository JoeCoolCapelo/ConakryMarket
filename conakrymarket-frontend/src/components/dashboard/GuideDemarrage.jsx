import React from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiCircle } from 'react-icons/fi';

// Guide des 4 premières étapes ; disparaît quand tout est fait.
const GuideDemarrage = ({ logo, nbCategories, nbProduits, lienPartage }) => {
  const etapes = [
    { cle: 'logo', fait: !!logo, texte: 'Ajoutez le logo de votre boutique', lien: '/dashboard/reglages' },
    { cle: 'categorie', fait: nbCategories > 0, texte: 'Créez votre première catégorie', lien: '/dashboard/categories' },
    { cle: 'produit', fait: nbProduits > 0, texte: 'Ajoutez votre premier produit', lien: '/dashboard/produits/nouveau' },
    { cle: 'partage', fait: !!lienPartage, texte: 'Partagez le lien de votre boutique (bouton « Copier » en haut de page)', lien: null },
  ];
  if (etapes.every((e) => e.fait)) return null;

  return (
    <section aria-label="Pour bien démarrer" className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 mb-8">
      <h2 className="text-lg font-bold text-accent-dark mb-4">Pour bien démarrer</h2>
      <ol className="space-y-3">
        {etapes.map((e) => (
          <li key={e.cle} data-fait={e.fait ? 'true' : 'false'} className="flex items-center gap-3 text-sm">
            {e.fait ? <FiCheckCircle className="text-secondary flex-shrink-0" size={20} aria-label="Fait" /> : <FiCircle className="text-gray-300 flex-shrink-0" size={20} aria-label="À faire" />}
            {e.lien && !e.fait ? (
              <Link to={e.lien} className="text-primary font-medium hover:underline">{e.texte}</Link>
            ) : (
              <span className={e.fait ? 'text-gray-400 line-through' : 'text-gray-700'}>{e.texte}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default GuideDemarrage;
