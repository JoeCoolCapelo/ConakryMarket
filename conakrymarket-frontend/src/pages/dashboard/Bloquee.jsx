import React from 'react';
import { FiSlash } from 'react-icons/fi';

// Aucun appel API ici : toute route marchand est refusée pour une boutique bloquée.
const Bloquee = () => (
  <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-100 shadow-sm p-12 text-center">
    <FiSlash size={56} className="mx-auto text-red-400 mb-4" />
    <h1 className="text-2xl font-black text-accent-dark mb-3">Boutique bloquée</h1>
    <p className="text-gray-600">Votre boutique est bloquée par ConakryMarket. Contactez le support pour en savoir plus.</p>
  </div>
);

export default Bloquee;
