import React, { useRef } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import SceneEmballage, { PRODUITS_EMBALLAGE, DUREE_APPROCHE, DUREE_DEPOSE, centrePose } from '../components/accueil/SceneEmballage';

function Banc() {
  const ref = useRef(null);
  return <section ref={ref} style={{ height: 4000 }}><SceneEmballage declencheur={ref} /></section>;
}

afterEach(() => vi.unstubAllGlobals());

describe('SceneEmballage', () => {
  it('huit produits : d\'abord la mode, puis le high-tech, chacun à son tour', () => {
    expect(PRODUITS_EMBALLAGE.map((p) => p.cle)).toEqual(['sweat', 'tshirt', 'baskets', 'casquette', 'smartphone', 'casque', 'montre', 'ecouteurs']);
    const debuts = PRODUITS_EMBALLAGE.map((p) => p.debut);
    expect([...debuts].sort((a, b) => a - b)).toEqual(debuts);
  });

  it('tout est posé après l\'ouverture (0,2) et avant le retour du couvercle (0,7)', () => {
    for (const p of PRODUITS_EMBALLAGE) {
      expect(p.debut).toBeGreaterThanOrEqual(0.2);
      expect(p.debut + DUREE_APPROCHE + DUREE_DEPOSE).toBeLessThanOrEqual(0.7);
    }
  });

  it('chaque produit entre depuis l\'extérieur de la scène', () => {
    for (const p of PRODUITS_EMBALLAGE) {
      const [x, y] = p.depart;
      expect(x < -0.5 || x > 1.5 || y < -0.5 || y > 1).toBe(true);
    }
  });

  it('posé, un produit tient entre l\'ouverture et le fond de la boîte (caché par la face et le couvercle)', () => {
    for (const p of PRODUITS_EMBALLAGE) {
      const haut = (centrePose(p.taille) - p.taille / 2) * 400;
      const bas = (centrePose(p.taille) + p.taille / 2) * 400;
      expect(haut).toBeGreaterThanOrEqual(150);
      expect(bas).toBeLessThanOrEqual(362);
    }
  });

  it('se monte et se démonte proprement (animations annulées au démontage)', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    const { container, unmount } = render(<Banc />);
    expect(container.querySelectorAll('[data-produit]')).toHaveLength(8);
    expect(() => unmount()).not.toThrow();
  });
});
