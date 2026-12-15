import React from 'react';
import { FiClock } from 'react-icons/fi';
import { useBoutique } from '../../hooks/useBoutique';
import LienTelephone from '../../components/LienTelephone';

const Indisponible = () => {
  const { boutique } = useBoutique();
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
