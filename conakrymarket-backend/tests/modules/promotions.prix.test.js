const { prixReduit, estActive, couvre, prixEffectif } = require('../../src/modules/promotions/prix');
test.each([
  [150000n, 20, 120000n], [99900n, 10, 89500n], [10000n, 15, 8500n], [9990n, 10, 8950n], [900n, 10, 800n], [500n, 50, 250n],
])('prixReduit(%s, %s) = %s', (p, pc, r) => expect(prixReduit(p, pc)).toBe(r));
test.each([[400n, 90], [40n, 10], [50n, 5]])('prixReduit(%s, %s) = null (pas de réduction)', (p, pc) =>
  expect(prixReduit(p, pc)).toBeNull());
test('estActive : début inclus, fin exclue, actif requis', () => {
  const p = { actif: true, debut: new Date('2026-12-20T00:00Z'), fin: new Date('2026-12-31T00:00Z') };
  expect(estActive(p, new Date('2026-12-20T00:00Z'))).toBe(true);
  expect(estActive(p, new Date('2026-12-31T00:00Z'))).toBe(false);
  expect(estActive({ ...p, actif: false }, new Date('2026-12-25T00:00Z'))).toBe(false);
});
test('couvre selon la portée', () => {
  const prod = { id: 'p1', categorie_id: 'c1' };
  expect(couvre({ portee: 'boutique', produit_ids: [] }, prod)).toBe(true);
  expect(couvre({ portee: 'categorie', categorie_id: 'c1', produit_ids: [] }, prod)).toBe(true);
  expect(couvre({ portee: 'categorie', categorie_id: null, produit_ids: [] }, prod)).toBe(false);
  expect(couvre({ portee: 'produits', produit_ids: ['p2'] }, prod)).toBe(false);
});
test('prixEffectif sans promo ou hors portée : prix normal, reduction null', () => {
  expect(prixEffectif({ id: 'p1', categorie_id: null, prix: 150000n }, null)).toEqual({ prix_effectif: 150000n, reduction: null });
  expect(prixEffectif({ id: 'p1', categorie_id: null, prix: 150000n }, { portee: 'boutique', pourcentage: 20, produit_ids: [] }))
    .toEqual({ prix_effectif: 120000n, reduction: 20 });
});
