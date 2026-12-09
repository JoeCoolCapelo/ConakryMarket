test('lève une erreur si JWT_SECRET manque', () => {
  jest.isolateModules(() => {
    const old = process.env.JWT_SECRET; delete process.env.JWT_SECRET;
    expect(() => require('../../src/core/config')).toThrow('Variable d\'environnement manquante : JWT_SECRET');
    process.env.JWT_SECRET = old;
  });
});
test('parse CORS_ORIGINS en liste', () => {
  jest.isolateModules(() => {
    process.env.CORS_ORIGINS = 'http://a.com, http://b.com';
    expect(require('../../src/core/config').corsOrigins).toEqual(['http://a.com', 'http://b.com']);
  });
});
test('NODE_ENV absent → env production (jamais development par défaut)', () => {
  jest.isolateModules(() => {
    const oldEnv = process.env.NODE_ENV; const oldSecret = process.env.JWT_SECRET;
    delete process.env.NODE_ENV;
    process.env.JWT_SECRET = 'x'.repeat(40);
    expect(require('../../src/core/config').env).toBe('production');
    process.env.NODE_ENV = oldEnv; process.env.JWT_SECRET = oldSecret;
  });
});

test.each([['0', 72], ['-5', 72], ['1.5', 72], ['abc', 72], ['', 72], ['48', 48], ['1', 1]])(
  'COMMANDE_EXPIRATION_HEURES=%p → %p', (valeur, attendu) => {
    jest.isolateModules(() => {
      const ancien = process.env.COMMANDE_EXPIRATION_HEURES;
      process.env.COMMANDE_EXPIRATION_HEURES = valeur;
      try {
        expect(require('../../src/core/config').commandes.expirationHeures).toBe(attendu);
      } finally {
        if (ancien === undefined) delete process.env.COMMANDE_EXPIRATION_HEURES;
        else process.env.COMMANDE_EXPIRATION_HEURES = ancien;
      }
    });
  });

describe('FRONTEND_URL et Brevo', () => {
  const NOMS = ['FRONTEND_URL', 'BREVO_API_KEY', 'BREVO_EXPEDITEUR_EMAIL', 'BREVO_EXPEDITEUR_NOM'];
  let anciens;
  beforeEach(() => { anciens = Object.fromEntries(NOMS.map((n) => [n, process.env[n]])); NOMS.forEach((n) => delete process.env[n]); });
  afterEach(() => {
    NOMS.forEach((n) => { if (anciens[n] === undefined) delete process.env[n]; else process.env[n] = anciens[n]; });
  });
  const charger = () => {
    let c;
    jest.isolateModules(() => { c = require('../../src/core/config'); });
    return c;
  };

  test('valeurs par défaut : frontend local, Brevo désactivé', () => {
    const c = charger();
    expect(c.frontendUrl).toBe('http://localhost:5173');
    expect(c.brevo).toEqual({ apiKey: '', expediteurEmail: '', expediteurNom: 'ConakryMarket' });
  });

  test('FRONTEND_URL sans / final', () => {
    process.env.FRONTEND_URL = 'https://conakrymarket.gn/';
    expect(charger().frontendUrl).toBe('https://conakrymarket.gn');
  });

  test('BREVO_API_KEY sans BREVO_EXPEDITEUR_EMAIL → erreur au chargement', () => {
    process.env.BREVO_API_KEY = 'cle';
    expect(charger).toThrow(/BREVO_EXPEDITEUR_EMAIL/);
  });

  test('Brevo complet', () => {
    Object.assign(process.env, { BREVO_API_KEY: 'cle', BREVO_EXPEDITEUR_EMAIL: 'no-reply@cm.gn', BREVO_EXPEDITEUR_NOM: 'CM' });
    expect(charger().brevo).toEqual({ apiKey: 'cle', expediteurEmail: 'no-reply@cm.gn', expediteurNom: 'CM' });
  });
});
