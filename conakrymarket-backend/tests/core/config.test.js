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
