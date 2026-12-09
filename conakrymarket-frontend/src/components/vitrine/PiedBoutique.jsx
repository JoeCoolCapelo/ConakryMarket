import React from 'react';
import { FiMapPin, FiPhone } from 'react-icons/fi';

const PiedBoutique = ({ boutique, afficherMention }) => (
  <footer className="bg-accent-dark text-gray-300 mt-16">
    <div className="max-w-7xl mx-auto px-4 py-10 grid gap-6 sm:grid-cols-2">
      <div>
        <p className="text-lg font-bold text-white mb-2">{boutique?.nom}</p>
        {boutique?.description && <p className="text-sm text-gray-400 max-w-md">{boutique.description}</p>}
      </div>
      <div className="space-y-2 text-sm">
        {boutique?.telephone && (
          <p className="flex items-center gap-2"><FiPhone /> {boutique.telephone}</p>
        )}
        {(boutique?.adresse || boutique?.ville) && (
          <p className="flex items-center gap-2"><FiMapPin /> {[boutique.adresse, boutique.ville].filter(Boolean).join(', ')}</p>
        )}
      </div>
    </div>
    {afficherMention && (
      <div className="border-t border-white/10 py-4 text-center text-xs text-gray-500">Propulsé par ConakryMarket</div>
    )}
  </footer>
);

export default PiedBoutique;
