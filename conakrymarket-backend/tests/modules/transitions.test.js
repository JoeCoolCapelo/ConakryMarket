const { transitionAutorisee } = require('../../src/modules/commandes/transitions');

const STATUTS = ['nouvelle', 'confirmee', 'payee', 'livree', 'annulee'];

// Table complète des 25 couples (de → vers) : true seulement pour les transitions autorisées.
const AUTORISEES = new Set([
  'nouvelle→confirmee', 'nouvelle→payee', 'nouvelle→livree', 'nouvelle→annulee',
  'confirmee→payee', 'confirmee→livree', 'confirmee→annulee',
  'payee→livree', 'payee→annulee',
]);

describe('transitionAutorisee', () => {
  for (const de of STATUTS) {
    for (const vers of STATUTS) {
      const attendu = AUTORISEES.has(`${de}→${vers}`);
      test(`${de} → ${vers} : ${attendu}`, () => {
        expect(transitionAutorisee(de, vers)).toBe(attendu);
      });
    }
  }

  test('exemples du plan', () => {
    expect(transitionAutorisee('nouvelle', 'livree')).toBe(true);
    expect(transitionAutorisee('payee', 'confirmee')).toBe(false);
    expect(transitionAutorisee('livree', 'annulee')).toBe(false);
    expect(transitionAutorisee('annulee', 'nouvelle')).toBe(false);
    expect(transitionAutorisee('payee', 'annulee')).toBe(true);
  });

  test('statut inconnu → false', () => {
    expect(transitionAutorisee('nouvelle', 'expediee')).toBe(false);
    expect(transitionAutorisee('expediee', 'livree')).toBe(false);
  });
});
