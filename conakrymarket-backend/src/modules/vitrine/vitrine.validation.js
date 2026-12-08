const { z } = require('zod');
const { normaliserTelephone } = require('../../core/telephone');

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

const telephone = z
  .string()
  .transform((v) => normaliserTelephone(v))
  .refine((v) => v !== null, 'Numéro de téléphone guinéen invalide.');

const commandeBody = z
  .object({
    client: z
      .object({
        nom: z.string().trim().min(2).max(100),
        telephone,
        email: z.string().trim().email('Adresse e-mail invalide').optional(),
        ville: z.string().trim().max(100).optional(),
        quartier: z.string().trim().max(100).optional(),
        details: z.string().trim().max(500).optional(),
      })
      .strict(),
    mode_paiement: z.enum(['especes_livraison', 'orange_money', 'mtn_momo']),
    articles: z
      .array(
        z.object({ produit_id: z.string().uuid(), quantite: z.number().int().min(1).max(100) }).strict()
      )
      .min(1)
      .max(50),
  })
  .strict();

const avisBody = z
  .object({
    produit_id: z.string().uuid(),
    note: z.number().int().min(1).max(5),
    commentaire: z.string().trim().max(1000).optional(),
  })
  .strict();

module.exports = { listeProduitsQuery, avisQuery, commandeBody, avisBody };
