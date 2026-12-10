import React from 'react';
import { FiMapPin, FiPhone } from 'react-icons/fi';

const PiedBoutique = ({ boutique, afficherMention }) => (
  <footer className="bg-accent-dark text-gray-300 mt-24 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
    <div className="max-w-7xl mx-auto px-6 py-16 grid gap-10 sm:grid-cols-2">
      <div>
        <p className="font-titre-vitrine text-2xl font-semibold text-white mb-3">{boutique?.nom}</p>
        {boutique?.description && <p className="text-sm leading-relaxed text-gray-400 max-w-md">{boutique.description}</p>}
      </div>
      <div className="space-y-3 text-sm">
        {boutique?.telephone && (
          <p className="flex items-center gap-2"><FiPhone /> {boutique.telephone}</p>
        )}
        {(boutique?.adresse || boutique?.ville) && (
          <p className="flex items-center gap-2"><FiMapPin /> {[boutique.adresse, boutique.ville].filter(Boolean).join(', ')}</p>
        )}
      </div>
    </div>
    {afficherMention && (
      <div className="border-t border-white/10 py-6 text-center text-xs text-gray-500">Propulsé par ConakryMarket</div>
    )}
  </footer>
);

export default PiedBoutique;
