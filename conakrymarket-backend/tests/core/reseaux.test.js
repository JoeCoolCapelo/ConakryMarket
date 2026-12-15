const { normaliserLienReseau } = require('../../src/modules/boutiques/reseaux');

describe('normaliserLienReseau', () => {
  test.each([
    ['facebook', 'https://www.facebook.com/chez.awa', 'https://www.facebook.com/chez.awa'],
    ['facebook', 'facebook.com/chezawa', 'https://facebook.com/chezawa'],
    ['facebook', 'http://m.facebook.com/chezawa', 'https://m.facebook.com/chezawa'],
    ['facebook', 'https://fb.com/chezawa', 'https://fb.com/chezawa'],
    ['facebook', 'chez.awa', 'https://www.facebook.com/chez.awa'],
    ['instagram', '@chez.awa', 'https://www.instagram.com/chez.awa'],
    ['instagram', 'instagram.com/chez_awa/', 'https://instagram.com/chez_awa/'],
    ['tiktok', '@chezawa', 'https://www.tiktok.com/@chezawa'],
    ['tiktok', 'https://www.tiktok.com/@chezawa', 'https://www.tiktok.com/@chezawa'],
  ])('%s : %s → %s', (reseau, valeur, attendu) => {
    expect(normaliserLienReseau(reseau, valeur)).toBe(attendu);
  });

  test.each([
    ['facebook', 'javascript:alert(1)'],
    ['facebook', 'https://facebook.com.pirate.gn/x'],
    ['facebook', 'https://pirate.gn/facebook.com'],
    ['instagram', 'https://www.facebook.com/chezawa'],
    ['instagram', 'data:text/html,x'],
    ['tiktok', 'ftp://tiktok.com/x'],
    ['tiktok', 'https://user:mdp@tiktok.com/x'],
    ['tiktok', 'deux mots'],
    ['tiktok', 'x'.repeat(301)],
    ['youtube', '@chezawa'],
  ])('%s : %s refusé', (reseau, valeur) => {
    expect(normaliserLienReseau(reseau, valeur)).toBeNull();
  });
});
