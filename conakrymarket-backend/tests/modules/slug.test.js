const { slugifier, validerSlug, trouverSlugLibre } = require('../../src/modules/boutiques/slug');

test('slugifier', () => {
  expect(slugifier('Épicerie Chez Fanta')).toBe('epicerie-chez-fanta');
  expect(slugifier('  Mode & Style!! 224 ')).toBe('mode-style-224');
});

test('slugifier tronque à 40 caractères sans tiret final', () => {
  const s = slugifier(`${'a'.repeat(39)} b`);
  expect(s.length).toBeLessThanOrEqual(40);
  expect(s.endsWith('-')).toBe(false);
});

test('validerSlug', () => {
  expect(validerSlug('ab')).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
  expect(validerSlug('admin')).toEqual({ ok: false, code: 'SLUG_RESERVE' });
  expect(validerSlug('Ma-Boutique')).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
  expect(validerSlug('a'.repeat(41))).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
  expect(validerSlug('chez-fanta')).toEqual({ ok: true });
});

// Faux client de transaction : seuls les slugs de `pris` existent.
const fauxTx = (pris) => ({
  boutique: {
    findMany: async ({ where }) =>
      pris.filter((slug) => slug.startsWith(where.slug.startsWith)).map((slug) => ({ slug })),
  },
});

test('trouverSlugLibre essaie base, puis base-2, base-3…', async () => {
  expect(await trouverSlugLibre('chez-fanta', fauxTx([]))).toBe('chez-fanta');
  expect(await trouverSlugLibre('chez-fanta', fauxTx(['chez-fanta', 'chez-fanta-2']))).toBe('chez-fanta-3');
});

test('trouverSlugLibre évite les slugs réservés, trop courts ou vides', async () => {
  expect(await trouverSlugLibre('admin', fauxTx([]))).toBe('admin-2');
  expect(await trouverSlugLibre('ab', fauxTx([]))).toBe('ab-2');
  expect(validerSlug(await trouverSlugLibre('', fauxTx([])))).toEqual({ ok: true });
});

test('trouverSlugLibre garde un suffixe dans la limite de 40 caractères', async () => {
  const base = 'a'.repeat(40);
  const s = await trouverSlugLibre(base, fauxTx([base]));
  expect(s).toBe(`${'a'.repeat(38)}-2`);
});

test('trouverSlugLibre fait une seule requête, même avec de nombreux slugs pris', async () => {
  const pris = ['chez-fanta', ...Array.from({ length: 200 }, (_, i) => `chez-fanta-${i + 2}`)];
  const tx = fauxTx(pris);
  const findMany = jest.spyOn(tx.boutique, 'findMany');
  expect(await trouverSlugLibre('chez-fanta', tx)).toBe('chez-fanta-202');
  expect(findMany).toHaveBeenCalledTimes(1);
});
