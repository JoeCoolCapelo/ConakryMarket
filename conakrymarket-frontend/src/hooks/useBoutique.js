import { createContext, useContext } from 'react';

// Informations publiques de la boutique, fournies par VitrineLayout :
// { slug, boutique, disponible, afficher_mention, moyens_paiement, recharger }
export const BoutiqueContext = createContext(null);

export const useBoutique = () => useContext(BoutiqueContext);
