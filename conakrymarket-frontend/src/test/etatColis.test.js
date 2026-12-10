import { describe, it, expect } from 'vitest';
import { etatColis, CARTON } from '../three/etatColis';

const pas = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe('etatColis', () => {
  it('p=0 : produits groupés au-dessus du carton, rien de fermé', () => {
    const e = etatColis(0);
    expect(e.produits.map((pr) => pr.cle)).toEqual(['pagnes', 'telephone', 'riz']);
    for (const pr of e.produits) {
      expect(pr.y).toBeGreaterThan(CARTON.hauteur);
      expect(Math.abs(pr.x)).toBeLessThan(1.5);
      expect(pr.dansCarton).toBe(false);
    }
    expect(e.rabats).toEqual([0, 0, 0, 0]);
    expect(e.adhesif).toBe(0);
    expect(e.etiquette).toBe(0);
    expect(e.tampon).toBe(0);
  });

  it('p=0,3 : produits écartés et hors carton', () => {
    const { produits } = etatColis(0.3);
    const xs = produits.map((pr) => pr.x);
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
    expect(xs[2] - xs[0]).toBeGreaterThanOrEqual(3);
    for (const pr of produits) expect(pr.dansCarton).toBe(false);
  });

  it('p=0,75 : tout est dans le carton, rabats encore ouverts', () => {
    const e = etatColis(0.75);
    for (const pr of e.produits) expect(pr.dansCarton).toBe(true);
    expect(e.rabats).toEqual([0, 0, 0, 0]);
  });

  it('p=0,9 : rabats fermés et adhésif posé', () => {
    const e = etatColis(0.9);
    expect(e.rabats).toEqual([1, 1, 1, 1]);
    expect(e.adhesif).toBe(1);
  });

  it('p=1 : étiquette et tampon posés', () => {
    const e = etatColis(1);
    expect(e.etiquette).toBe(1);
    expect(e.tampon).toBe(1);
  });

  it('rabats et adhésif ne décroissent jamais', () => {
    let avant = etatColis(0);
    for (const p of pas(100).slice(1)) {
      const e = etatColis(p);
      e.rabats.forEach((a, i) => expect(a).toBeGreaterThanOrEqual(avant.rabats[i]));
      expect(e.adhesif).toBeGreaterThanOrEqual(avant.adhesif);
      avant = e;
    }
  });

  it('p est borné à [0, 1]', () => {
    expect(etatColis(-1)).toEqual(etatColis(0));
    expect(etatColis(2)).toEqual(etatColis(1));
  });

  it('chute échelonnée : à p=0,6 certains produits sont dedans, d\'autres non', () => {
    const { produits } = etatColis(0.6);
    expect(produits.some((pr) => pr.dansCarton)).toBe(true);
    expect(produits.some((pr) => !pr.dansCarton)).toBe(true);
  });

  it('ouverture de la caméra : 1 à p=0, décroît entre 0,06 et 0,15, 0 ensuite', () => {
    expect(etatColis(0).camera.ouverture).toBe(1);
    expect(etatColis(0.06).camera.ouverture).toBe(1);
    const milieu = etatColis(0.105).camera.ouverture;
    expect(milieu).toBeGreaterThan(0);
    expect(milieu).toBeLessThan(1);
    for (const p of [0.15, 0.3, 0.75, 1]) expect(etatColis(p).camera.ouverture).toBe(0);
  });

  it('valeurs toujours finies et caméra définie', () => {
    for (const p of pas(50)) {
      const e = etatColis(p);
      for (const pr of e.produits) {
        for (const k of ['x', 'y', 'z', 'rotX', 'rotY', 'rotZ', 'echelle']) expect(Number.isFinite(pr[k])).toBe(true);
      }
      for (const k of ['angle', 'elevation', 'hauteur', 'distance', 'ouverture']) expect(Number.isFinite(e.camera[k])).toBe(true);
    }
  });
});
