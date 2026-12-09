import React from 'react';
import { formatPrice } from '../../utils/formatPrice';

const OPERATEURS = { orange_money: 'Orange Money', mtn_momo: 'MTN MoMo' };

export const libelleMoyen = (type) =>
  OPERATEURS[type] || (type === 'especes_livraison' ? 'Espèces à la livraison' : type);

// Phrase d'instructions de paiement (données `instructions_paiement` de l'API).
const InstructionsPaiement = ({ instructions }) => {
  if (!instructions) return null;
  const { type, numero, montant_total, reference } = instructions;
  const montant = formatPrice(montant_total);
  const texte = OPERATEURS[type] && numero
    ? `Envoyez ${montant} par ${OPERATEURS[type]} au ${numero} en indiquant ${reference}.`
    : `Vous paierez ${montant} en espèces à la livraison.`;
  return <p className="text-gray-700">{texte}</p>;
};

export default InstructionsPaiement;
