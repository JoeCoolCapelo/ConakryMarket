import React from 'react';
import { FiClock, FiTruck } from 'react-icons/fi';

// Horaires et livraison saisis par le marchand (texte libre) ; rien si les deux sont vides.
const InfosPratiques = ({ horaires, livraison }) => {
  const blocs = [
    { titre: "Horaires d'ouverture", texte: horaires, Icone: FiClock },
    { titre: 'Livraison', texte: livraison, Icone: FiTruck },
  ].filter((b) => b.texte);
  if (blocs.length === 0) return null;
  return (
    <section aria-label="Infos pratiques" className="max-w-7xl mx-auto px-4 mt-20">
      <div className={`grid gap-6 ${blocs.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {blocs.map(({ titre, texte, Icone }) => (
          <div key={titre} className="flex gap-4 rounded-2xl border border-stone-200 p-6">
            <Icone aria-hidden="true" className="mt-1 shrink-0 text-boutique" size={22} />
            <div>
              <h2 className="font-titre-vitrine text-2xl text-stone-900">{titre}</h2>
              <p className="mt-2 text-stone-600 leading-relaxed whitespace-pre-line">{texte}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default InfosPratiques;
