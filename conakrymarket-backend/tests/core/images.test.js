const { estImageDeLaBoutique, dossierBoutique, imagesConfigurees } = require('../../src/core/images');

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const url = (id, base = 'https://res.cloudinary.com/cm-test/image/upload/v1') => `${base}/conakrymarket/boutiques/${id}/x.jpg`;

describe('estImageDeLaBoutique', () => {
  test('URL du dossier de la boutique → true', () => {
    expect(estImageDeLaBoutique(url(A), A)).toBe(true);
  });

  test.each([
    ['dossier d\'une autre boutique', url(B)],
    ['protocole http', url(A).replace('https:', 'http:')],
    ['autre cloud', url(A, 'https://res.cloudinary.com/autre/image/upload/v1')],
    ['autre hôte', 'https://evil.com/cm-test/image/upload/v1/conakrymarket/boutiques/' + A + '/x.jpg'],
    ['hôte trompeur (userinfo)', `https://res.cloudinary.com@evil.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}/x.jpg`],
    ['sous-domaine', url(A).replace('res.cloudinary.com', 'res.cloudinary.com.evil.com')],
    ['ressource vidéo', url(A, 'https://res.cloudinary.com/cm-test/video/upload/v1')],
    ['javascript:', 'javascript:alert(1)'],
    ['chaîne quelconque', 'pas une url'],
    ['vide', ''],
    ['overlay vers une autre boutique', `https://res.cloudinary.com/cm-test/image/upload/l_conakrymarket:boutiques:${B}:x/fl_layer_apply/conakrymarket/boutiques/${A}/x.jpg`],
    ['overlay fetch', `https://res.cloudinary.com/cm-test/image/upload/l_fetch:aHR0cDovL2V2aWw=/fl_layer_apply/conakrymarket/boutiques/${A}/x.jpg`],
    ['query string', url(A) + '?a=1'],
    ['fragment', url(A) + '#x'],
    ['segment ..', `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}/../${B}/x.jpg`],
    ['segment encodé', `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}/%2e%2e/x.jpg`],
    ['nom encodé', `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}/a%20b.jpg`],
    ['sous-dossier', `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}/sous/x.jpg`],
    ['extension non image', url(A).replace('x.jpg', 'x.svg')],
    ['préfixe de boutique', `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${A}0/x.jpg`],
  ])('%s → false', (_, u) => {
    expect(estImageDeLaBoutique(u, A)).toBe(false);
  });

  test('avec et sans version → true', () => {
    expect(estImageDeLaBoutique(`https://res.cloudinary.com/cm-test/image/upload/v123/conakrymarket/boutiques/${A}/ab_C-1.webp`, A)).toBe(true);
    expect(estImageDeLaBoutique(`https://res.cloudinary.com/cm-test/image/upload/conakrymarket/boutiques/${A}/ab.png`, A)).toBe(true);
  });

  test('valeur non textuelle → false', () => {
    expect(estImageDeLaBoutique(null, A)).toBe(false);
    expect(estImageDeLaBoutique(undefined, A)).toBe(false);
  });
});

test('dossierBoutique', () => {
  expect(dossierBoutique(A)).toBe(`conakrymarket/boutiques/${A}`);
});

test('imagesConfigurees est faux sans clé API (environnement de test)', () => {
  expect(imagesConfigurees()).toBe(false);
});
