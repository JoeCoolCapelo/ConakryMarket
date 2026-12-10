import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { motionValue } from 'framer-motion';
import Scene3DColis, { placerLegendes } from '../components/accueil/Scene3DColis';
import { creerSceneColis } from '../three/sceneColis';
import { webglDisponible } from '../utils/webgl';

// La vraie scène demande WebGL : on la remplace par un double qui trace les appels.
const scene = vi.hoisted(() => ({
  maj: null, redimensionner: null, positionsEcran: null, detruire: null,
}));
vi.mock('../three/sceneColis', () => ({ creerSceneColis: vi.fn() }));

let rappelVisibilite;
class ObservateurIntersection {
  constructor(rappel) { rappelVisibilite = rappel; }
  observe() {}
  unobserve() {}
  disconnect() {}
}
class ObservateurTaille {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const creerLegendes = () => ['Une', 'Deux', 'Trois'].map((texte) => {
  const p = document.createElement('p');
  p.textContent = texte;
  document.body.appendChild(p);
  return p;
});

beforeEach(() => {
  Object.assign(scene, {
    maj: vi.fn(),
    redimensionner: vi.fn(),
    positionsEcran: vi.fn(() => [{ x: 80, y: 300 }, { x: 187, y: 250 }, { x: 295, y: 300 }]),
    detruire: vi.fn(),
  });
  creerSceneColis.mockReset();
  creerSceneColis.mockImplementation(() => scene);
  vi.stubGlobal('IntersectionObserver', ObservateurIntersection);
  vi.stubGlobal('ResizeObserver', ObservateurTaille);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('Scene3DColis', () => {
  it('monte un canvas masqué aux lecteurs d\'écran et y crée la scène', () => {
    const legendes = creerLegendes();
    render(<Scene3DColis progression={motionValue(0)} legendesRefs={{ current: legendes }} />);
    const canvas = screen.getByTestId('canvas-colis');
    expect(canvas.tagName).toBe('CANVAS');
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(creerSceneColis).toHaveBeenCalledWith(canvas);
    expect(scene.maj).toHaveBeenCalledWith(0);
  });

  it('suit la progression et place les légendes par transform, sans état React', () => {
    const legendes = creerLegendes();
    const progression = motionValue(0);
    render(<Scene3DColis progression={progression} legendesRefs={{ current: legendes }} />);
    act(() => progression.set(0.3));
    expect(scene.maj).toHaveBeenLastCalledWith(0.3);
    for (const el of legendes) {
      expect(el.style.position).toBe('absolute');
      expect(el.style.transform).toMatch(/^translate3d\(/);
    }
  });

  it('met le rendu en pause hors de l\'écran', () => {
    const progression = motionValue(0);
    render(<Scene3DColis progression={progression} legendesRefs={{ current: creerLegendes() }} />);
    act(() => rappelVisibilite([{ isIntersecting: false }]));
    scene.maj.mockClear();
    act(() => progression.set(0.5));
    expect(scene.maj).not.toHaveBeenCalled();
    act(() => rappelVisibilite([{ isIntersecting: true }]));
    expect(scene.maj).toHaveBeenLastCalledWith(0.5);
  });

  it('détruit la scène au démontage et rend les légendes à leur mise en page', () => {
    const legendes = creerLegendes();
    const progression = motionValue(0.3);
    const { unmount } = render(<Scene3DColis progression={progression} legendesRefs={{ current: legendes }} />);
    unmount();
    expect(scene.detruire).toHaveBeenCalledTimes(1);
    for (const el of legendes) {
      expect(el.style.position).toBe('');
      expect(el.style.transform).toBe('');
    }
    scene.maj.mockClear();
    progression.set(0.4);
    expect(scene.maj).not.toHaveBeenCalled();
  });

  it('signale l\'échec si la scène ne peut pas être créée', () => {
    creerSceneColis.mockImplementation(() => { throw new Error('contexte WebGL refusé'); });
    const surEchec = vi.fn();
    render(<Scene3DColis progression={motionValue(0)} legendesRefs={{ current: creerLegendes() }} surEchec={surEchec} />);
    expect(surEchec).toHaveBeenCalledTimes(1);
  });

  it("revient à la version dessinée si le contexte WebGL est perdu, et cesse d'écouter au démontage", () => {
    const surEchec = vi.fn();
    const { unmount } = render(
      <Scene3DColis progression={motionValue(0)} legendesRefs={{ current: creerLegendes() }} surEchec={surEchec} />,
    );
    const canvas = screen.getByTestId('canvas-colis');
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(surEchec).toHaveBeenCalledTimes(1);
    unmount();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(surEchec).toHaveBeenCalledTimes(1);
  });
});

describe('placerLegendes', () => {
  const chevauche = (a, b) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

  it('à 375 px : aucune légende ne déborde ni n\'en chevauche une autre', () => {
    const largeur = 375;
    const hauteur = 667;
    // Largeur max 42 vw (157 px) : les trois ne tiennent pas côte à côte, il faut les étager.
    const tailles = [{ l: 157, h: 34 }, { l: 150, h: 34 }, { l: 157, h: 51 }];
    const ancres = [{ x: 70, y: 310 }, { x: 187, y: 300 }, { x: 305, y: 345 }];
    const boites = placerLegendes({ ancres, tailles, largeur, hauteur })
      .map((b, i) => ({ ...b, ...tailles[i] }));
    for (const b of boites) {
      expect(b.x).toBeGreaterThanOrEqual(8);
      expect(b.x + b.l).toBeLessThanOrEqual(largeur - 8);
      expect(b.y).toBeGreaterThanOrEqual(8);
      expect(b.y + b.h).toBeLessThanOrEqual(hauteur - 8);
    }
    for (let i = 0; i < boites.length; i += 1) {
      for (let j = i + 1; j < boites.length; j += 1) expect(chevauche(boites[i], boites[j])).toBe(false);
    }
  });

  it('centre chaque légende sous son ancre quand la place le permet', () => {
    const tailles = [{ l: 100, h: 20 }, { l: 100, h: 20 }, { l: 100, h: 20 }];
    const ancres = [{ x: 200, y: 300 }, { x: 600, y: 200 }, { x: 1000, y: 300 }];
    const boites = placerLegendes({ ancres, tailles, largeur: 1280, hauteur: 800 });
    expect(boites).toEqual([{ x: 150, y: 300 }, { x: 550, y: 200 }, { x: 950, y: 300 }]);
  });
});

describe('webglDisponible', () => {
  const simulerGetContext = (impl) => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(impl);
  afterEach(() => vi.restoreAllMocks());

  it('faux sans les interfaces WebGL (jsdom)', () => {
    expect(webglDisponible()).toBe(false);
  });

  it('vrai si un contexte webgl2 ou webgl est créé, et le libère', () => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    const liberer = vi.fn();
    const getContext = simulerGetContext((type) => (type === 'webgl'
      ? { getExtension: () => ({ loseContext: liberer }) }
      : null));
    expect(webglDisponible()).toBe(true);
    expect(getContext).toHaveBeenCalledWith('webgl2', { failIfMajorPerformanceCaveat: true });
    expect(getContext).toHaveBeenCalledWith('webgl', { failIfMajorPerformanceCaveat: true });
    expect(liberer).toHaveBeenCalled();
  });

  it('faux si aucun contexte ou si la création lève une erreur', () => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    simulerGetContext(() => null);
    expect(webglDisponible()).toBe(false);
    simulerGetContext(() => { throw new Error('refusé'); });
    expect(webglDisponible()).toBe(false);
  });
});
