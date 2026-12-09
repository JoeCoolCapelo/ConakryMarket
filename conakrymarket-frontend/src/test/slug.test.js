import { describe, it, expect } from 'vitest';
import { slugifier } from '../utils/slug';

describe('slugifier', () => {
  it('normalise accents, symboles et espaces', () => {
    expect(slugifier('Boutique Fanta & Fils — Kaloum')).toBe('boutique-fanta-fils-kaloum');
    expect(slugifier('Café Étoilé')).toBe('cafe-etoile');
  });

  it('retire les tirets de tête et de queue, et tronque à 40 caractères', () => {
    expect(slugifier('  --Ma boutique!--  ')).toBe('ma-boutique');
    const long = slugifier('a'.repeat(30) + ' ' + 'b'.repeat(30));
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith('-')).toBe(false);
  });

  it('renvoie une chaîne vide pour une entrée vide', () => {
    expect(slugifier('')).toBe('');
    expect(slugifier(undefined)).toBe('');
  });
});
