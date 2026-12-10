const SOMBRE = '#1C1917';
const BLANC = '#FFFFFF';
const FOND_CLAIR = '#FFFBEB';

const canal = (v) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

// #RGB ou #RRGGBB -> [r, g, b] (0-255), ou null si invalide.
const versRgb = (hex) => {
  let h = typeof hex === 'string' ? hex.trim() : '';
  if (/^#[0-9a-f]{3}$/i.test(h)) h = `#${[...h.slice(1)].map((c) => c + c).join('')}`;
  if (!/^#[0-9a-f]{6}$/i.test(h)) return null;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
};

const luminance = ([r, g, b]) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);

// Rapport de contraste WCAG entre deux couleurs hexadécimales (1 si l'une est invalide).
export const contraste = (a, b) => {
  const [ra, rb] = [versRgb(a), versRgb(b)];
  if (!ra || !rb) return 1;
  const [la, lb] = [luminance(ra), luminance(rb)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// Couleur de texte posée sur `hex` : blanc ou sombre, selon le meilleur contraste.
export const texteSurCouleur = (hex) => {
  if (!versRgb(hex)) return BLANC;
  return contraste(hex, SOMBRE) > contraste(hex, BLANC) ? SOMBRE : BLANC;
};

const versHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

// Couleur de la boutique utilisée comme texte sur fond clair : assombrie (vers le noir) jusqu'au contraste visé.
export const couleurTexteSurClair = (hex, fond = FOND_CLAIR, cible = 4.5) => {
  const rgb = versRgb(hex);
  if (!rgb) return SOMBRE;
  if (contraste(hex, fond) >= cible) return hex;
  for (let part = 0.05; part <= 1; part += 0.05) {
    const mixte = versHex(rgb.map((v) => v * (1 - part)));
    if (contraste(mixte, fond) >= cible) return mixte;
  }
  return SOMBRE;
};
