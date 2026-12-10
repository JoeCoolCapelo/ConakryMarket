import React from 'react';
import { FiMessageCircle } from 'react-icons/fi';

// Numéro guinéen (9 chiffres) → format international pour wa.me.
export const versInternational = (numero) => {
  const chiffres = String(numero || '').replace(/\D/g, '');
  if (!chiffres) return '';
  return chiffres.length === 9 ? `224${chiffres}` : chiffres;
};

// Lien wa.me avec message d'accroche ; chaîne vide sans numéro valide.
export const lienWhatsApp = (numero, nomBoutique) => {
  const cible = versInternational(numero);
  if (!cible) return '';
  const message = encodeURIComponent(`Bonjour, j'ai une question${nomBoutique ? ` sur ${nomBoutique}` : ''}.`);
  return `https://wa.me/${cible}?text=${message}`;
};

const BoutonWhatsApp = ({ numero, nomBoutique }) => {
  const lien = lienWhatsApp(numero, nomBoutique);
  if (!lien) return null;
  return (
    <a
      href={lien}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Écrire sur WhatsApp"
      className="hidden md:flex fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-green-500 hover:bg-green-600 text-white items-center justify-center shadow-lg transition-colors"
    >
      <FiMessageCircle size={26} />
    </a>
  );
};

export default BoutonWhatsApp;
