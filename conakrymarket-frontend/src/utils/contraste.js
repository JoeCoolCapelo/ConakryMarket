const SOMBRE = '#1C1917';
const BLANC = '#FFFFFF';

const canal = (v) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

// Couleur de texte lisible sur `hex` (#RGB ou #RRGGBB) : sombre si la couleur est claire, sinon blanc.
export const texteSurCouleur = (hex) => {
  let h = typeof hex === 'string' ? hex.trim() : '';
  if (/^#[0-9a-f]{3}$/i.test(h)) h = `#${[...h.slice(1)].map((c) => c + c).join('')}`;
  if (!/^#[0-9a-f]{6}$/i.test(h)) return BLANC;
  const [r, g, b] = [1, 3, 5].map((i) => canal(parseInt(h.slice(i, i + 2), 16)));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.3 ? SOMBRE : BLANC;
};
