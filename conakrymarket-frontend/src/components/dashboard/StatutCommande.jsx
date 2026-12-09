import React from 'react';

export const STATUTS_COMMANDE = {
  nouvelle: { libelle: 'Nouvelle', classes: 'bg-blue-100 text-blue-800 border-blue-200' },
  confirmee: { libelle: 'Confirmée', classes: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  payee: { libelle: 'Payée', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  livree: { libelle: 'Livrée', classes: 'bg-green-100 text-green-800 border-green-200' },
  annulee: { libelle: 'Annulée', classes: 'bg-red-100 text-red-800 border-red-200' },
};

const StatutCommande = ({ statut, ...reste }) => {
  const { libelle, classes } = STATUTS_COMMANDE[statut] || { libelle: statut, classes: 'bg-gray-100 text-gray-800 border-gray-200' };
  return <span {...reste} className={`px-3 py-1 rounded-full text-xs font-bold border ${classes}`}>{libelle}</span>;
};

export default StatutCommande;
