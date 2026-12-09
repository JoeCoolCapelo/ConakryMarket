import React, { useEffect, useRef, useState } from 'react';

// Animations de l'espace admin : apparition décalée et compteur animé (0 → valeur) quand la carte entre dans l'écran.
export const AnimStyles = () => (
  <style>{`
    @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes pulseRing {
      0%   { box-shadow: 0 0 0 0 rgba(139,92,246,0.35); }
      70%  { box-shadow: 0 0 0 10px rgba(139,92,246,0); }
      100% { box-shadow: 0 0 0 0 rgba(139,92,246,0); }
    }
    .anim-fade-up { animation: fadeSlideUp 0.55s cubic-bezier(.22,1,.36,1) both; }
    .kpi-pulse { animation: pulseRing 2.2s infinite; }
    .card-hover { transition: transform 0.2s ease, box-shadow 0.2s ease; }
    .card-hover:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08) !important; }
  `}</style>
);

const useEnVue = () => {
  const ref = useRef(null);
  const [vu, setVu] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([entree]) => { if (entree.isIntersecting) { setVu(true); obs.disconnect(); } }, { threshold: 0.15 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, vu];
};

const useCompteur = (cible, actif, duree = 1400) => {
  const [valeur, setValeur] = useState(0);
  useEffect(() => {
    if (!actif || typeof cible !== 'number' || cible === 0 || typeof requestAnimationFrame === 'undefined') { setValeur(cible); return undefined; }
    let debut = null;
    let image;
    const pas = (ts) => {
      if (debut === null) debut = ts;
      const progression = Math.min((ts - debut) / duree, 1);
      setValeur(Math.round((1 - (1 - progression) ** 3) * cible));
      if (progression < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [cible, actif, duree]);
  return valeur;
};

const COULEURS = {
  purple: 'bg-purple-100 text-purple-600',
  orange: 'bg-orange-100 text-orange-600',
  green: 'bg-green-100 text-green-600',
  blue: 'bg-blue-100 text-blue-600',
  red: 'bg-red-100 text-red-600',
};

// `valeur` : nombre (compteur animé) ou texte déjà formaté.
const CarteChiffre = ({ icone, libelle, valeur, couleur = 'purple', delai = 0 }) => {
  const [ref, vu] = useEnVue();
  const compte = useCompteur(valeur, vu);
  return (
    <div
      ref={ref}
      className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4 card-hover"
      style={{ opacity: vu ? 1 : 0, animation: vu ? `fadeSlideUp 0.55s cubic-bezier(.22,1,.36,1) ${delai}ms both` : 'none' }}
    >
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center kpi-pulse ${COULEURS[couleur]}`}>{icone}</div>
      <div>
        <p className="text-xs text-gray-500 font-medium">{libelle}</p>
        <p className="text-xl font-black text-gray-900">{typeof valeur === 'number' ? compte.toLocaleString('fr-FR') : valeur}</p>
      </div>
    </div>
  );
};

export default CarteChiffre;
