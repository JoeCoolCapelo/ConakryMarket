import React from 'react';
import { libelleMoyen } from './InstructionsPaiement';

// « Commander en trois gestes » : rappelle le déroulé d'une commande, avec les moyens de paiement de la boutique.
const TroisGestes = ({ moyens = [], whatsapp }) => {
  const etapes = [
    { titre: 'Choisissez', texte: 'Ajoutez vos articles au panier, sans créer de compte.' },
    { titre: 'Confirmez', texte: `Votre commande arrive directement à la boutique${whatsapp ? ', qui vous répond sur WhatsApp.' : '.'}` },
    { titre: 'Payez', texte: moyens.map((m) => libelleMoyen(m.type)).join(' · ') },
  ];
  return (
    <section className="max-w-7xl mx-auto px-4 mt-20 mb-8">
      <h2 className="font-titre-vitrine text-3xl md:text-4xl text-center text-stone-900 mb-10">Commander en trois gestes</h2>
      <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
        {etapes.map((e, i) => (
          <li key={e.titre} className="text-center">
            <span className="font-titre-vitrine text-5xl text-boutique">{i + 1}</span>
            <h3 className="mt-2 text-sm font-semibold uppercase tracking-[0.2em] text-stone-900">{e.titre}</h3>
            {e.texte && <p className="mt-2 text-stone-600 leading-relaxed">{e.texte}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default TroisGestes;
