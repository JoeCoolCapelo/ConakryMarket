const { calculerStatut, estDisponible } = require('../../src/modules/boutiques/statut');

const M = new Date('2026-12-07T12:00:00Z');
const j = (n) => new Date(M.getTime() + n * 24 * 60 * 60 * 1000);

describe('calculerStatut', () => {
  test.each([
    [{ date_fin_essai: j(10), date_fin_abonnement: null }, 'essai'],
    [{ date_fin_essai: j(-1), date_fin_abonnement: null }, 'suspendue'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(20) }, 'active'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(7) }, 'alerte'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(-0.01) }, 'suspendue'],
    [{ date_fin_essai: j(5), date_fin_abonnement: j(60) }, 'active'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: new Date(M) }, 'suspendue'],
    [{ date_fin_essai: j(3), date_fin_abonnement: new Date(M) }, 'essai'],
    [{ date_fin_essai: null, date_fin_abonnement: null }, 'suspendue'],
  ])('%o → %s', (b, attendu) => expect(calculerStatut(b, M, 7)).toBe(attendu));
});

describe('estDisponible', () => {
  test('non bloquée et non suspendue', () => {
    expect(estDisponible({ bloquee_par_admin: false, statut: 'essai' })).toBe(true);
    expect(estDisponible({ bloquee_par_admin: false, statut: 'alerte' })).toBe(true);
    expect(estDisponible({ bloquee_par_admin: false, statut: 'suspendue' })).toBe(false);
    expect(estDisponible({ bloquee_par_admin: true, statut: 'active' })).toBe(false);
  });
});
