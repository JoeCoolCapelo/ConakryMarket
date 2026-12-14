import { describe, it, expect } from 'vitest';
import { recadrage, opaciteProduits, opaciteBoite } from '../components/accueil/ScenePhotos';

describe('ScenePhotos', () => {
  it('sans grossissement, aucun décalage', () => {
    expect(recadrage(18, 76, 1)).toEqual({ x: 0, y: 0 });
  });

  it('amène le point visé au centre quand c\'est possible', () => {
    // z = 2, point à 40 % : 2 × (50 − 40) = 20 %, sous la borne de 50 %.
    expect(recadrage(40, 60, 2)).toEqual({ x: 20, y: -20 });
  });

  it('ne laisse jamais de bord vide : décalage borné à (z − 1) × 50 %', () => {
    const { x, y } = recadrage(0, 100, 1.7);
    expect(x).toBeCloseTo(35, 5);
    expect(y).toBeCloseTo(-35, 5);
  });

  it('les produits s\'effacent pendant que la boîte apparaît, et la boîte reste à la fin', () => {
    expect(opaciteProduits(0.3)).toBe(1);
    expect(opaciteProduits(0.7)).toBe(0);
    expect(opaciteBoite(0.4)).toBe(0);
    expect(opaciteBoite(1)).toBe(1);
  });
});
