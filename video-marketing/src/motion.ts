// Primitives d'animation (reprises des fiches video-shotcraft : E / seg / lerp / rand).
// Tout est calculé à partir du numéro d'image : rendu déterministe.
export const E = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inCubic: (t: number) => t * t * t,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t: number) => 1 - Math.pow(1 - t, 4),
  outQuint: (t: number) => 1 - Math.pow(1 - t, 5),
  outExpo: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: (t: number, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  spring: (t: number, bounce = 0.25) => {
    const w = 8 + 8 * (1 - bounce);
    return 1 - Math.exp(-6 * t) * Math.cos(w * t * bounce * 2.2);
  },
};

export const lerp = (t: number, a: number, b: number) => a + (b - a) * t;

/** Progression 0→1 entre les images f0 et f1 (bornée), passée dans une courbe. */
export const prog = (f: number, f0: number, f1: number, ease: (x: number) => number = E.linear) =>
  ease(Math.min(1, Math.max(0, (f - f0) / (f1 - f0))));

export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Charte ConakryMarket (tailwind.config.js du site)
export const C = {
  orange: '#EA580C',
  orangeClair: '#F97316',
  orangeFonce: '#C2410C',
  creme: '#FFFBEB',
  cremeAlt: '#FEF3C7',
  encre: '#1C1917',
  encreDouce: '#57534E',
  blanc: '#FFFFFF',
  whatsapp: '#25D366',
};
