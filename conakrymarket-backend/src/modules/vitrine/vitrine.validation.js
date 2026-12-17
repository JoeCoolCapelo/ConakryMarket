const { z } = require('zod');
const { normaliserTelephone } = require('../../core/telephone');
const { entier, pagination } = require('../../core/validation');

const listeProduitsQuery = z
  .object({
    categorie: z.string().min(1).max(100).optional(),
    q: z.string().min(1).max(100).optional(),
    prix_min: entier(0, Number.MAX_SAFE_INTEGER).optional(),
    prix_max: entier(0, Number.MAX_SAFE_INTEGER).optional(),
    mis_en_avant: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
    promo: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
    tri: z.enum(['recent', 'prix_asc', 'prix_desc']).optional().default('recent'),
    ...pagination(24, 48),
  })
  .strict();

const avisQuery = z.object({ ...pagination(10, 50) }).strict();

// Chaîne optionnelle : rognée, et '' (après rognage) équivaut à absent.
const optionnel = (schema) => z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
  schema.optional()
);

const MAX_PAR_LIGNE = 50;
const MAX_TOTAL = 200;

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
        email: optionnel(z.string().email('Adresse e-mail invalide')),
        ville: optionnel(z.string().max(100)),
        // Le vendeur doit savoir où livrer : quartier et description du lieu obligatoires.
        quartier: z.string({ error: (iss) => (iss.input === undefined ? 'Indiquez votre quartier.' : undefined) }).trim()
          .min(2, 'Indiquez votre quartier.').max(100),
        details: z.string({ error: (iss) => (iss.input === undefined ? 'Décrivez où livrer votre commande.' : undefined) }).trim()
          .min(10, 'Décrivez où livrer : un repère, une rue, la couleur du portail…').max(500),
      })
      .strict(),
    mode_paiement: z.enum(['especes_livraison', 'orange_money', 'mtn_momo']),
    // Total affiché au client : refusé (PRIX_MODIFIE) s'il diffère du total recalculé.
    total_attendu: z.number().int().nonnegative(),
    articles: z
      .array(
        z.object({ produit_id: z.string().uuid(), quantite: z.number().int().min(1).max(MAX_PAR_LIGNE) }).strict()
      )
      .min(1)
      .max(50)
      .refine((l) => l.reduce((s, a) => s + a.quantite, 0) <= MAX_TOTAL, {
        message: `${MAX_TOTAL} articles maximum par commande.`,
      }),
  })
  .strict();

const avisBody = z
  .object({
    produit_id: z.string().uuid(),
    note: z.number().int().min(1).max(5),
    commentaire: optionnel(z.string().max(1000)),
  })
  .strict();

module.exports = { listeProduitsQuery, avisQuery, commandeBody, avisBody };
