const { formaterReference } = require('../../src/modules/commandes/reference');

test('formaterReference complète à 4 chiffres minimum', () => {
  expect(formaterReference(42)).toBe('CMD-0042');
  expect(formaterReference(12345)).toBe('CMD-12345');
  expect(formaterReference(1)).toBe('CMD-0001');
});
