import React from 'react';

// Champ de numéro guinéen : l'indicatif +224 est affiché en fixe, on ne tape que les 9 chiffres (6XX XX XX XX).
// Un numéro collé avec son indicatif (+224…, 00224…, 224…) est accepté : l'indicatif est retiré.
// `value` et `onChange` utilisent le numéro complet « +224XXXXXXXXX » ('' si le champ est vide).

// Les numéros guinéens commencent par 6 : un « 2 » ou un « 0 » en tête est forcément le début de l'indicatif.
export const chiffresLocaux = (brut) => {
  let chiffres = String(brut ?? '').replace(/\D/g, '');
  if (chiffres.startsWith('00224')) chiffres = chiffres.slice(5);
  else if (chiffres.startsWith('224')) chiffres = chiffres.slice(3);
  return chiffres.slice(0, 9);
};

export const formaterLocal = (chiffres) => [chiffres.slice(0, 3), chiffres.slice(3, 5), chiffres.slice(5, 7), chiffres.slice(7, 9)]
  .filter(Boolean).join(' ');

export const numeroComplet = (brut) => {
  const chiffres = chiffresLocaux(brut);
  return chiffres ? `+224${chiffres}` : '';
};

// Vrai si le numéro a la forme attendue (9 chiffres commençant par 6).
export const telephoneValide = (brut) => /^6\d{8}$/.test(chiffresLocaux(brut));

const ChampTelephone = ({ value, onChange, className = '', ...props }) => (
  <div className="relative">
    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-sm font-medium text-stone-500" aria-hidden="true">
      +224
    </span>
    <input
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder="6XX XX XX XX"
      {...props}
      value={formaterLocal(chiffresLocaux(value))}
      onChange={(e) => onChange(numeroComplet(e.target.value))}
      className={`${className} !pl-16`}
    />
  </div>
);

export default ChampTelephone;
