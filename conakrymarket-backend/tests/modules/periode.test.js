const { ajouterDuree, calculerPeriode } = require('../../src/modules/abonnements/periode');

const M = new Date('2026-12-09T12:00:00Z');
const j = (n) => new Date(M.getTime() + n * 24 * 60 * 60 * 1000);
const iso = (d) => d.toISOString();

describe('ajouterDuree', () => {
  test.each([
    ['2027-01-31T10:00:00Z', 'mensuel', '2027-02-28T10:00:00.000Z'],
    ['2028-01-31T10:00:00Z', 'mensuel', '2028-02-29T10:00:00.000Z'],
    ['2028-02-29T10:00:00Z', 'annuel', '2029-02-28T10:00:00.000Z'],
    ['2027-03-15T10:00:00Z', 'mensuel', '2027-04-15T10:00:00.000Z'],
    ['2027-12-31T10:00:00Z', 'mensuel', '2028-01-31T10:00:00.000Z'],
  ])('%s + %s → %s', (depart, duree, attendu) => {
    expect(iso(ajouterDuree(new Date(depart), duree))).toBe(attendu);
  });

  test('ne modifie pas la date passée', () => {
    const d = new Date('2027-01-31T10:00:00Z');
    ajouterDuree(d, 'mensuel');
    expect(iso(d)).toBe('2027-01-31T10:00:00.000Z');
  });
});

describe('calculerPeriode', () => {
  const F1 = 'formule-1';
  const F2 = 'formule-2';
  const demande = { formule_id: F1, duree: 'mensuel' };
  const calc = (boutique, d = demande) => calculerPeriode({ boutique, demande: d, maintenant: M, seuilAlerteJours: 7 });

  test('boutique active, même formule : repart de l\'ancienne échéance', () => {
    const fin = j(40);
    const r = calc({ formule_id: F1, date_fin_essai: j(-60), date_fin_abonnement: fin });
    expect(r.date_debut).toEqual(fin);
    expect(r.date_fin).toEqual(ajouterDuree(fin, 'mensuel'));
    expect(r.etaitSuspendue).toBe(false);
  });

  test('boutique en alerte (5 jours restants) : repart de l\'ancienne échéance', () => {
    const fin = j(5);
    const r = calc({ formule_id: F1, date_fin_essai: j(-60), date_fin_abonnement: fin });
    expect(r.date_debut).toEqual(fin);
    expect(r.etaitSuspendue).toBe(false);
  });

  test('boutique suspendue : repart de maintenant', () => {
    const r = calc({ formule_id: F1, date_fin_essai: j(-60), date_fin_abonnement: j(-10) });
    expect(r.date_debut).toEqual(M);
    expect(r.date_fin).toEqual(ajouterDuree(M, 'mensuel'));
    expect(r.etaitSuspendue).toBe(true);
  });

  test('boutique en essai, même formule : repart de la fin de l\'essai', () => {
    const fin = j(8);
    const r = calc({ formule_id: F1, date_fin_essai: fin, date_fin_abonnement: null });
    expect(r.date_debut).toEqual(fin);
    expect(r.etaitSuspendue).toBe(false);
  });

  test('boutique en essai, autre formule : repart de maintenant', () => {
    const r = calc({ formule_id: F2, date_fin_essai: j(8), date_fin_abonnement: null });
    expect(r.date_debut).toEqual(M);
  });

  test('formule différente avec 40 jours restants : repart de maintenant', () => {
    const r = calc({ formule_id: F2, date_fin_essai: j(-60), date_fin_abonnement: j(40) });
    expect(r.date_debut).toEqual(M);
    expect(r.etaitSuspendue).toBe(false);
  });

  test('boutique suspendue sur une autre formule : etaitSuspendue vrai, maintenant', () => {
    const r = calc({ formule_id: F2, date_fin_essai: j(-60), date_fin_abonnement: j(-3) });
    expect(r.date_debut).toEqual(M);
    expect(r.etaitSuspendue).toBe(true);
  });

  test('durée annuelle', () => {
    const fin = j(40);
    const r = calc({ formule_id: F1, date_fin_essai: j(-60), date_fin_abonnement: fin }, { formule_id: F1, duree: 'annuel' });
    expect(r.date_fin).toEqual(ajouterDuree(fin, 'annuel'));
  });
});
