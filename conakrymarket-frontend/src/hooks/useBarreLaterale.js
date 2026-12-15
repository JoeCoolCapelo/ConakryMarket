import { useEffect, useState } from 'react';

// Barre latérale des espaces vendeur et admin sur grand écran : pleine par défaut, ou réduite aux icônes ;
// le choix « réduite » (valeur stockée « cachee ») est mémorisé sur l'appareil, par espace (clé cm:barre-laterale:<espace>).
export const useBarreLaterale = (espace) => {
  const cle = `cm:barre-laterale:${espace}`;
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(cle) !== 'cachee'; } catch { return true; }
  });

  useEffect(() => {
    try {
      if (visible) localStorage.removeItem(cle);
      else localStorage.setItem(cle, 'cachee');
    } catch { /* stockage indisponible : le choix vaut pour la session */ }
  }, [cle, visible]);

  return [visible, () => setVisible((v) => !v)];
};
