import { useEffect, useState } from 'react';

const REQUETE = '(prefers-reduced-motion: reduce)';

const lireRequete = () => (
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REQUETE)
    : null
);

// Vrai si le système demande de réduire les animations. Relu à chaque montage
// (contrairement à useReducedMotion de framer-motion, qui met la valeur en cache pour toute la page).
export function useMouvementReduit() {
  const [reduit, setReduit] = useState(() => Boolean(lireRequete()?.matches));

  useEffect(() => {
    const requete = lireRequete();
    if (!requete) return undefined;
    const maj = () => setReduit(Boolean(requete.matches));
    maj();
    requete.addEventListener?.('change', maj);
    return () => requete.removeEventListener?.('change', maj);
  }, []);

  return reduit;
}

export default useMouvementReduit;
