import React from 'react';

// Numéro → cible tel: : 9 chiffres guinéens → +224…, sinon chiffres avec le « + » éventuel. '' si vide.
export const cibleTelephone = (numero) => {
  const brut = String(numero || '').trim();
  const chiffres = brut.replace(/\D/g, '');
  if (!chiffres) return '';
  if (chiffres.length === 9) return `+224${chiffres}`;
  return brut.startsWith('+') || brut.startsWith('00') ? `+${chiffres.replace(/^00/, '')}` : chiffres;
};

// Numéro cliquable : un appui ouvre le clavier d'appel du téléphone avec le numéro déjà composé.
const LienTelephone = ({ numero, className = '', children }) => {
  const cible = cibleTelephone(numero);
  if (!cible) return children ?? null;
  return (
    <a href={`tel:${cible}`} className={className} aria-label={`Appeler le ${numero}`}>
      {children ?? numero}
    </a>
  );
};

export default LienTelephone;
