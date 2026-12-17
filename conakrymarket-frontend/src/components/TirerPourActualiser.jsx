import React, { useEffect, useRef, useState } from 'react';
import { FiArrowDown, FiRefreshCw } from 'react-icons/fi';
import { dejaInstallee } from '../utils/installation';

// Dans l'appli installée (mode standalone), Android et iOS n'offrent plus « tirer pour actualiser » :
// on le recrée. Écouteurs passifs : le défilement normal n'est jamais bloqué.
const RESISTANCE = 0.5; // le rond descend moitié moins vite que le doigt
const MAX = 120;
const SEUIL = 80;

const champActif = () => document.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]');

// Le geste ne part que si rien entre le doigt et la page n'est déjà défilé (panier, menu, liste…).
function departAutorise(cible) {
  if (window.scrollY > 0 || champActif()) return false;
  if (cible?.closest?.('[role="dialog"]')) return false;
  for (let el = cible; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
  }
  return true;
}

const recharger = () => window.location.reload();

const TirerPourActualiser = ({ actif = dejaInstallee(), onActualiser = recharger }) => {
  const [distance, setDistance] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const geste = useRef(null); // { x, y, vertical } pendant un geste autorisé
  const distanceRef = useRef(0);

  useEffect(() => {
    if (!actif) return undefined;
    const fixer = (d) => { distanceRef.current = d; setDistance(d); };

    const debut = (e) => {
      const t = e.touches?.[0];
      geste.current = t && departAutorise(e.target) ? { x: t.clientX, y: t.clientY, vertical: null } : null;
    };
    const deplacement = (e) => {
      const g = geste.current;
      const t = e.touches?.[0];
      if (!g || !t) return;
      const dx = t.clientX - g.x;
      const dy = t.clientY - g.y;
      if (g.vertical === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) g.vertical = Math.abs(dy) > Math.abs(dx);
      if (g.vertical === false || dy <= 0 || window.scrollY > 0) {
        fixer(0);
        if (g.vertical === false) geste.current = null;
        return;
      }
      fixer(Math.min(dy * RESISTANCE, MAX));
    };
    const fin = () => {
      const pret = geste.current && distanceRef.current >= SEUIL;
      geste.current = null;
      fixer(0);
      if (pret) {
        setEnCours(true);
        onActualiser();
      }
    };

    const options = { passive: true };
    window.addEventListener('touchstart', debut, options);
    window.addEventListener('touchmove', deplacement, options);
    window.addEventListener('touchend', fin, options);
    window.addEventListener('touchcancel', fin, options);
    return () => {
      window.removeEventListener('touchstart', debut, options);
      window.removeEventListener('touchmove', deplacement, options);
      window.removeEventListener('touchend', fin, options);
      window.removeEventListener('touchcancel', fin, options);
    };
  }, [actif, onActualiser]);

  if (!actif || (distance === 0 && !enCours)) return null;
  const pret = distance >= SEUIL;
  const decalage = enCours ? SEUIL : distance;

  return (
    <div
      className="fixed left-1/2 top-0 z-[100] flex flex-col items-center pointer-events-none"
      style={{ transform: `translate(-50%, ${decalage - 44}px)` }}
      role="status"
      aria-live="polite"
    >
      <div className="w-10 h-10 rounded-full bg-white shadow-lg border border-stone-100 flex items-center justify-center text-primary">
        {enCours
          ? <FiRefreshCw size={20} className="animate-spin" aria-hidden="true" />
          : <FiArrowDown size={20} aria-hidden="true" style={{ transform: `rotate(${pret ? 180 : (distance / SEUIL) * 180}deg)` }} />}
      </div>
      {(pret || enCours) && (
        <span className="mt-2 rounded-full bg-white/95 shadow px-3 py-1 text-xs font-semibold text-stone-700">
          {enCours ? 'Actualisation…' : 'Relâchez pour actualiser'}
        </span>
      )}
    </div>
  );
};

export default TirerPourActualiser;
