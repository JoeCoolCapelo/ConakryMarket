const { z } = require('zod');

const MAX_PAGE = 1000000;

const entier = (min, max) =>
  z.string().regex(/^\d+$/, 'Entier attendu').transform(Number).pipe(
    max === undefined ? z.number().int().min(min) : z.number().int().min(min).max(max)
  );

const pagination = (parPageDefaut, parPageMax) => ({
  page: entier(1, MAX_PAGE).optional().default('1'),
  par_page: entier(1, parPageMax).optional().default(String(parPageDefaut)),
});

const listeProduitsQuery = z
  .object({
    categorie: z.string().min(1).max(100).optional(),
    q: z.string().min(1).max(100).optional(),
    prix_min: entier(0, Number.MAX_SAFE_INTEGER).optional(),
    prix_max: entier(0, Number.MAX_SAFE_INTEGER).optional(),
    mis_en_avant: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
    tri: z.enum(['recent', 'prix_asc', 'prix_desc']).optional().default('recent'),
    ...pagination(24, 48),
  })
  .strict();

const avisQuery = z.object({ ...pagination(10, 50) }).strict();

module.exports = { listeProduitsQuery, avisQuery };
