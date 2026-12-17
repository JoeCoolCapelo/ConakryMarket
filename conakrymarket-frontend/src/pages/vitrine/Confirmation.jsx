import React from 'react';
import BoutonInstaller from '../../components/BoutonInstaller';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { FiCheckCircle, FiCopy } from 'react-icons/fi';
import toast from 'react-hot-toast';
import InstructionsPaiement from '../../components/vitrine/InstructionsPaiement';
import { formatPrice } from '../../utils/formatPrice';

// Moment idéal : le client vient de commander et voudra suivre sa commande.
const EncartInstallation = () => (
  <BoutonInstaller
    libelle="Installer ConakryMarket pour retrouver cette boutique en un geste"
    className="w-full text-sm text-stone-800 bg-white border border-stone-200 rounded-2xl px-4 py-3 hover:bg-stone-50"
  />
);

const Confirmation = () => {
  const { slug } = useParams();
  const { state } = useLocation();

  // Sans données de commande (accès direct, rechargement) : retour à l'accueil de la boutique.
  if (!state?.commande) return <Navigate to={`/b/${slug}`} replace />;

  const { commande, instructions_paiement, lien_suivi, articles = [] } = state;
  const lien = `${window.location.origin}${lien_suivi}`;

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(lien);
      toast.success('Lien copié');
    } catch {
      toast.error('Copie impossible : sélectionnez le lien et copiez-le.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <FiCheckCircle size={56} className="mx-auto text-secondary mb-4" />
        <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-1">Commande enregistrée</h1>
        <p className="text-gray-600">Numéro de commande</p>
        <p className="text-2xl font-black text-boutique">{commande.reference}</p>
      </div>

      <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 mb-6">
        <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-3">Comment payer</h2>
        <InstructionsPaiement instructions={instructions_paiement} />
      </section>

      {articles.length > 0 && (
        <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 mb-6">
          <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-3">Récapitulatif</h2>
          <ul className="space-y-2 text-sm text-gray-700">
            {articles.map((l) => (
              <li key={l.produit_id} className="flex justify-between gap-3">
                <span>{l.nom} × {l.quantite}</span>
                <span className="whitespace-nowrap">{formatPrice(l.prix * l.quantite)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between font-bold text-stone-900 border-t border-gray-100 mt-4 pt-4">
            <span>Total</span>
            <span>{formatPrice(commande.montant_total)}</span>
          </div>
        </section>
      )}

      <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 mb-6">
        <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-2">Suivre ma commande</h2>
        <p className="text-sm text-gray-600 mb-3">Conservez ce lien : il vous permet de suivre votre commande sans compte.</p>
        <div className="flex items-center gap-2">
          <Link to={lien_suivi} className="flex-1 min-w-0 truncate text-sm text-boutique underline">{lien}</Link>
          <button type="button" onClick={copier} className="flex items-center gap-1.5 text-sm font-semibold border border-stone-200 rounded-full px-4 py-2 hover:bg-stone-50">
            <FiCopy size={14} /> Copier
          </button>
        </div>
      </section>

      <EncartInstallation />

      <div className="text-center">
        <Link to={`/b/${slug}/produits`} className="text-boutique font-semibold hover:underline">Continuer mes achats</Link>
      </div>
    </div>
  );
};

export default Confirmation;
