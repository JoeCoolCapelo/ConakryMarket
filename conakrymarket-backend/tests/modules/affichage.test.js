const { nomPublic } = require('../../src/modules/vitrine/affichage');

describe('nomPublic', () => {
  test.each([
    ['Mariama Diallo', 'Mariama D.'],
    ['Mamadou Saliou Bah', 'Mamadou B.'],
    ['  Mariama   Diallo  ', 'Mariama D.'],
    ['Aïssatou', 'Aïssatou'],
    ['  Aïssatou ', 'Aïssatou'],
    ['mamadou bah', 'mamadou b.'],
  ])('%j → %j', (entree, attendu) => {
    expect(nomPublic(entree)).toBe(attendu);
  });
  test('valeur vide ou nulle → chaîne vide', () => {
    expect(nomPublic('')).toBe('');
    expect(nomPublic('   ')).toBe('');
    expect(nomPublic(null)).toBe('');
  });
});
