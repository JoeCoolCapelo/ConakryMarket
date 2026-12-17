import React from 'react';
import { Link } from 'react-router-dom';
import { FiClock, FiTool } from 'react-icons/fi';
import { useBoutique } from '../../hooks/useBoutique';
import LienTelephone from '../../components/LienTelephone';

// « En préparation » : le vendeur n'a pas encore confirmé son adresse email (boutique tout juste créée).
const EnPreparation = ({ nom, estProprietaire }) => (
  <div className="max-w-xl mx-auto px-4 py-24 text-center">
    <FiTool size={48} className="mx-auto text-boutique mb-6" aria-hidden="true" />
    <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-3">Boutique en préparation</h1>
    {estProprietaire ? (
      <p className="text-gray-600">
        Confirmez votre adresse email pour ouvrir votre boutique à vos clients : cliquez sur le bouton de l'email de bienvenue,
        ou demandez un nouveau lien depuis votre <Link to="/dashboard" className="font-semibold text-boutique underline underline-offset-4">tableau de bord</Link>.
      </p>
    ) : (
      <p className="text-gray-600">{nom} ouvre très bientôt. Revenez dans quelques instants.</p>
    )}
  </div>
);

const Indisponible = ({ enPreparation = false, estProprietaire = false }) => {
  const { boutique } = useBoutique();
  if (enPreparation) return <EnPreparation nom={boutique.nom} estProprietaire={estProprietaire} />;
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <FiClock size={48} className="mx-auto text-boutique mb-6" />
      <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-3">Cette boutique est temporairement indisponible</h1>
      <p className="text-gray-600">
        {boutique.nom} ne prend pas de commandes pour le moment. Revenez bientôt.
        {boutique.telephone && (
          <> Vous pouvez la joindre au{' '}
            <LienTelephone numero={boutique.telephone} className="font-semibold text-boutique underline underline-offset-4" />.
          </>
        )}
      </p>
    </div>
  );
};

export default Indisponible;
