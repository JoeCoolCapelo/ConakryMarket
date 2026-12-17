// Briques zod partagées par les modules (vitrine, marchand).
const { z } = require('zod');

const MAX_PAGE = 1000000;

const entier = (min, max) =>
  z.string().regex(/^\d+$/, 'Entier attendu').transform(Number).pipe(
    max === undefined ? z.number().int().min(min) : z.number().int().min(min).max(max)
  );

const pagination = (parPageDefaut, parPageMax) => ({
  page: entier(1, MAX_PAGE).optional().prefault('1'),
  par_page: entier(1, parPageMax).optional().prefault(String(parPageDefaut)),
});

// Champ effaçable : '' (après rognage) → null, undefined → absent, sinon valeur rognée validée par schema.
const nullable = (schema) => z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v),
  schema.nullable().optional()
);

module.exports = { entier, pagination, nullable };
