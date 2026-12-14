import React, { useRef } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import SceneEmballage, { PRODUITS_EMBALLAGE, DUREE_APPROCHE, DUREE_DEPOSE, POSE_A_PLAT, pivoter, bordCouvercle, rebordsCouvercle, TAILLE } from '../components/accueil/SceneEmballage';

function Banc() {
  const ref = useRef(null);
  return <section ref={ref} style={{ height: 4000 }}><SceneEmballage declencheur={ref} /></section>;
}

const appliquer = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f];

afterEach(() => vi.unstubAllGlobals());

describe('SceneEmballage', () => {
  it('les huit articles de la tenue : d\'abord les vêtements, puis les accessoires', () => {
    expect(PRODUITS_EMBALLAGE.map((p) => p.cle)).toEqual(['pantalon', 'veste', 'escarpins', 'sac', 'parfum', 'lunettes', 'boucles', 'bracelet']);
    const debuts = PRODUITS_EMBALLAGE.map((p) => p.debut);
    expect([...debuts].sort((a, b) => a - b)).toEqual(debuts);
  });

  it('seuls le pantalon et la veste sont pliés', () => {
    expect(PRODUITS_EMBALLAGE.filter((p) => p.plie).map((p) => p.cle)).toEqual(['pantalon', 'veste']);
  });

  it('tout est rangé avant que le couvercle se rabatte (0,7)', () => {
    for (const p of PRODUITS_EMBALLAGE) {
      expect(p.debut).toBeGreaterThanOrEqual(0.2);
      expect(p.debut + DUREE_APPROCHE + DUREE_DEPOSE).toBeLessThan(0.7);
    }
  });

  it('chaque article entre depuis l\'extérieur de la boîte', () => {
    for (const p of PRODUITS_EMBALLAGE) {
      const [x, y] = p.depart;
      expect(x < 0 || x > TAILLE || y < 0 || y > TAILLE).toBe(true);
    }
  });

  it('pivoter : la charnière ne bouge pas et le bord du couvercle va où on le demande', () => {
    const o = [244, 353]; const u = [356, 116]; const v = [60, -357];
    const autreBout = [o[0] + u[0], o[1] + u[1]];
    for (const t of [0, 0.3, 0.7, 1]) {
      const w = bordCouvercle(t);
      const m = pivoter(o, u, v, w);
      appliquer(m, o).forEach((c, i) => expect(c).toBeCloseTo(o[i], 6));
      appliquer(m, autreBout).forEach((c, i) => expect(c).toBeCloseTo(autreBout[i], 6));
      appliquer(m, [o[0] + v[0], o[1] + v[1]]).forEach((c, i) => expect(c).toBeCloseTo(o[i] + w[i], 6));
    }
  });

  it('le couvercle tourne en arc (debout → à plat) au lieu de s\'écraser sur la charnière', () => {
    expect(bordCouvercle(0)).toEqual([60, -357]);
    bordCouvercle(1).forEach((c, i) => expect(c).toBeCloseTo([-192, 142][i], 6));
    // À mi-course, le bord reste loin de la charnière : il décrit un arc, il ne passe pas par elle (il raccourcit seulement quand il fait face à l’œil).
    for (const t of [0.25, 0.5, 0.75]) expect(Math.hypot(...bordCouvercle(t))).toBeGreaterThan(120);
  });

  it('rabats du couvercle : une fois fermé, le rabat avant pend sous le bord avant de la boîte', () => {
    const pts = rebordsCouvercle(1).rabat.split(' ').map((c) => c.split(',').map(Number));
    // Les deux premiers points sont sur le bord avant ; les deux derniers, plus bas à l'écran.
    expect(pts[3][1]).toBeGreaterThan(pts[0][1] + 20);
    expect(pts[2][1]).toBeGreaterThan(pts[1][1] + 20);
    expect(rebordsCouvercle(0.8).oreille).toMatch(/^M[\d.,-]+ L/);
  });

  it('pose à plat : rotation + inclinaison + échelle redonnent la base (charnière, profondeur) de la boîte', () => {
    const r = (POSE_A_PLAT.rotation * Math.PI) / 180;
    const k = Math.tan((POSE_A_PLAT.skewX * Math.PI) / 180);
    const sy = POSE_A_PLAT.rapportY;
    // matrice = R(r) · inclinaison(k) · échelle(1, sy) ; colonnes : image de x et de y
    const colX = [Math.cos(r), Math.sin(r)];
    const colY = [Math.cos(r) * k * sy - Math.sin(r) * sy, Math.sin(r) * k * sy + Math.cos(r) * sy];
    const u = [356, 116]; const v = [-192, 142];
    const n = (w) => w.map((c) => c / Math.hypot(...w));
    n(u).forEach((c, i) => expect(colX[i]).toBeCloseTo(c, 2));
    n(v).forEach((c, i) => expect(colY[i]).toBeCloseTo(c, 1));
  });

  it('se monte et se démonte proprement (animations annulées au démontage)', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    const { container, unmount } = render(<Banc />);
    expect(container.querySelectorAll('[data-produit]')).toHaveLength(8);
    expect(container.querySelectorAll('[data-pli]')).toHaveLength(2);
    expect(() => unmount()).not.toThrow();
  });
});
