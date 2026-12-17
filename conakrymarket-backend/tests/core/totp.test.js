const totp = require('../../src/core/totp');

// Base32 du secret ASCII « 12345678901234567890 » des vecteurs de la RFC 6238 (SHA-1).
const SECRET_RFC = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const pas = (secondes) => Math.floor(secondes / 30);

describe('TOTP (RFC 6238)', () => {
  test('vecteurs de la RFC (6 derniers chiffres)', () => {
    expect(totp.codeTotp(SECRET_RFC, pas(59))).toBe('287082');
    expect(totp.codeTotp(SECRET_RFC, pas(1111111109))).toBe('081804');
    expect(totp.codeTotp(SECRET_RFC, pas(1234567890))).toBe('005924');
    expect(totp.codeTotp(SECRET_RFC, pas(2000000000))).toBe('279037');
  });

  test('verifierCode : fenêtre de ±1 pas, renvoie le pas accepté', () => {
    const maintenant = 1111111109 * 1000;
    const p = pas(1111111109);
    expect(totp.verifierCode(SECRET_RFC, totp.codeTotp(SECRET_RFC, p), { maintenant })).toBe(p);
    expect(totp.verifierCode(SECRET_RFC, totp.codeTotp(SECRET_RFC, p - 1), { maintenant })).toBe(p - 1);
    expect(totp.verifierCode(SECRET_RFC, totp.codeTotp(SECRET_RFC, p + 1), { maintenant })).toBe(p + 1);
    expect(totp.verifierCode(SECRET_RFC, totp.codeTotp(SECRET_RFC, p - 2), { maintenant })).toBeNull();
    expect(totp.verifierCode(SECRET_RFC, ' 081 804 ', { maintenant })).toBe(p);
    expect(totp.verifierCode(SECRET_RFC, '12345', { maintenant })).toBeNull();
    expect(totp.verifierCode(SECRET_RFC, 'abcdef', { maintenant })).toBeNull();
  });

  test('rejeu : un pas déjà utilisé (ou antérieur) est refusé', () => {
    const maintenant = 1111111109 * 1000;
    const p = pas(1111111109);
    const code = totp.codeTotp(SECRET_RFC, p);
    expect(totp.verifierCode(SECRET_RFC, code, { maintenant, dernierPas: p })).toBeNull();
    expect(totp.verifierCode(SECRET_RFC, totp.codeTotp(SECRET_RFC, p - 1), { maintenant, dernierPas: p - 1 })).toBeNull();
    expect(totp.verifierCode(SECRET_RFC, code, { maintenant, dernierPas: p - 1 })).toBe(p);
  });

  test('genererSecret : base32 de 32 caractères (20 octets), différent à chaque appel', () => {
    const a = totp.genererSecret();
    expect(a).toMatch(/^[A-Z2-7]{32}$/);
    expect(totp.genererSecret()).not.toBe(a);
    expect(totp.codeTotp(a, 1)).toMatch(/^\d{6}$/);
  });

  test('urlOtpauth : émetteur ConakryMarket et compte encodés', () => {
    const url = totp.urlOtpauth({ secret: 'ABC', email: 'admin@mail.com' });
    expect(url).toBe('otpauth://totp/ConakryMarket:admin%40mail.com?secret=ABC&issuer=ConakryMarket&algorithm=SHA1&digits=6&period=30');
  });

  test('chiffrer / dechiffrer : aller-retour, sortie différente à chaque fois, altération détectée', () => {
    const c1 = totp.chiffrer('SECRET');
    expect(c1).not.toContain('SECRET');
    expect(totp.chiffrer('SECRET')).not.toBe(c1);
    expect(totp.dechiffrer(c1)).toBe('SECRET');
    const altere = c1.slice(0, -2) + (c1.endsWith('A') ? 'BB' : 'AA');
    expect(() => totp.dechiffrer(altere)).toThrow();
  });

  test('codes de secours : 10 codes xxxx-xxxx uniques, hash insensible à la casse et aux espaces', () => {
    const { codes, hashes } = totp.genererCodesSecours();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(hashes).toEqual(codes.map(totp.hacherCodeSecours));
    expect(totp.hacherCodeSecours(` ${codes[0].toUpperCase().replace('-', '')} `)).toBe(hashes[0]);
    expect(hashes[0]).toMatch(/^[0-9a-f]{64}$/);
  });
});
