import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiChevronRight, FiShoppingBag, FiX } from 'react-icons/fi';
import BoutonInstaller from '../components/BoutonInstaller';
import { espaceDuRole } from '../routes/Gardes';
import { imageOptimisee } from '../utils/imageCloudinary';
import { lireBoutiquesVisitees, oublierBoutiqueVisitee } from '../utils/boutiquesVisitees';

// Page d'ouverture de l'application installée, pour le client : les boutiques dont il a ouvert le lien sur ce
// téléphone (une boutique par vendeur, rien à créer ici) et un accès « Se connecter » pour les vendeurs.
// Les commandes restent dans chaque boutique (onglet « Commandes »).
const MonEspace = () => {
  const [boutiques, setBoutiques] = useState(lireBoutiquesVisitees);
  const { token, utilisateur } = useSelector((state) => state.auth);
  const connecte = !!(token && utilisateur);

  const retirer = (slug) => {
    oublierBoutiqueVisitee(slug);
    setBoutiques(lireBoutiquesVisitees());
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="bg-white border-b border-stone-100">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <img src="/icones/icone-192.png" alt="" className="w-9 h-9 rounded-xl" />
          <span className="font-bold text-lg">ConakryMarket</span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-8">
        <section aria-labelledby="titre-boutiques">
          <h1 id="titre-boutiques" className="text-2xl font-bold mb-1">Boutiques visitées</h1>
          <p className="text-sm text-stone-600 mb-4">Les boutiques dont vous avez ouvert le lien sur ce téléphone.</p>
          {boutiques.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center">
              <FiShoppingBag size={40} className="mx-auto text-stone-300 mb-3" aria-hidden="true" />
              <p className="font-semibold mb-1">Aucune boutique pour l'instant</p>
              <p className="text-sm text-stone-600">Ouvrez le lien d'une boutique, reçu par exemple sur WhatsApp : elle s'ajoutera ici.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {boutiques.map((b) => (
                <li key={b.slug} className="flex items-center gap-2 bg-white rounded-2xl border border-stone-200 pr-2">
                  <Link to={`/b/${b.slug}`} className="flex-1 min-w-0 flex items-center gap-4 p-4">
                    {b.logo_url ? (
                      <img src={imageOptimisee(b.logo_url, 120)} alt="" className="w-12 h-12 rounded-full object-cover border border-stone-100 shrink-0" />
                    ) : (
                      <span aria-hidden="true" className="w-12 h-12 rounded-full bg-orange-100 text-orange-700 font-bold text-lg flex items-center justify-center shrink-0">
                        {b.nom.trim().charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="flex-1 min-w-0 font-semibold truncate">{b.nom}</span>
                    <FiChevronRight className="shrink-0 text-stone-400" aria-hidden="true" />
                  </Link>
                  <button
                    type="button" onClick={() => retirer(b.slug)} aria-label={`Retirer ${b.nom} de la liste`}
                    className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  >
                    <FiX aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="titre-vendeur" className="bg-white rounded-2xl border border-stone-200 p-5">
          <h2 id="titre-vendeur" className="font-bold text-lg mb-1">Espace vendeur</h2>
          <p className="text-sm text-stone-600 mb-4">Vous vendez sur ConakryMarket ? Gérez votre boutique, vos produits et vos commandes.</p>
          {connecte ? (
            <Link to={espaceDuRole(utilisateur.role)} className="block text-center bg-primary text-white font-semibold rounded-full py-3 hover:opacity-90">
              Ouvrir mon tableau de bord
            </Link>
          ) : (
            <Link to="/connexion" className="block text-center bg-primary text-white font-semibold rounded-full py-3 hover:opacity-90">Se connecter</Link>
          )}
        </section>

        <div className="text-center">
          <BoutonInstaller className="text-primary underline underline-offset-4 py-2" />
        </div>
      </main>
    </div>
  );
};

export default MonEspace;
