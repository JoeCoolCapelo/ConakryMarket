// Montant en GNF avec une espace ordinaire comme séparateur de milliers : 150000 → '150 000 GNF'.
export const formatPrice = (price) => {
  if (price === undefined || price === null || price === '') return '';
  const nombre = Math.round(Number(price));
  if (!Number.isFinite(nombre)) return '';
  const chiffres = String(Math.abs(nombre)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${nombre < 0 ? '-' : ''}${chiffres} GNF`;
};
