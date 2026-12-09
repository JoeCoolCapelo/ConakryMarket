import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Node récent expose un localStorage global incomplet qui masque celui de jsdom : on le remplace par un stockage en mémoire.
const creerStockage = () => {
  const donnees = new Map();
  return {
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => { donnees.set(cle, String(valeur)); },
    removeItem: (cle) => { donnees.delete(cle); },
    clear: () => donnees.clear(),
    key: (i) => Array.from(donnees.keys())[i] ?? null,
    get length() { return donnees.size; },
  };
};
Object.defineProperty(globalThis, 'localStorage', { value: creerStockage(), configurable: true, writable: true });

afterEach(() => {
  cleanup();
  localStorage.clear();
});
