const { z } = require('zod');
const { normaliserTelephone } = require('../../core/telephone');
const { nullable } = require('../../core/validation');

const telephone = z
  .string()
  .transform((v) => normaliserTelephone(v))
  .refine((v) => v !== null, 'Numéro de téléphone guinéen invalide.');

// Forme seulement : l'appartenance à la boutique (estImageDeLaBoutique) est vérifiée par le service.
const urlImage = nullable(z.string().max(2048));

const majBoutiqueBody = z
  .object({
    nom: z.string().trim().min(1).max(100).optional(),
    description: nullable(z.string().max(1000)),
    couleur_principale: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur hexadécimale attendue (#RRGGBB).').optional(),
    telephone: nullable(telephone),
    whatsapp: nullable(telephone),
    adresse: nullable(z.string().max(200)),
    ville: nullable(z.string().max(100)),
    logo_url: urlImage,
    banniere_url: urlImage,
  })
  .strict();

const slugBody = z
  .object({ slug: z.string().transform((v) => v.trim().toLowerCase()) })
  .strict();

const TYPES_AVEC_NUMERO = ['orange_money', 'mtn_momo'];

const moyen = z
  .object({
    type: z.enum(['especes_livraison', 'orange_money', 'mtn_momo']),
    numero: z.string().trim().max(30).nullish(),
    actif: z.boolean(),
  })
  .strict()
  .transform((m, ctx) => {
    if (!TYPES_AVEC_NUMERO.includes(m.type)) return { type: m.type, numero: null, actif: m.actif };
    const brut = m.numero === undefined || m.numero === null || m.numero === '' ? null : m.numero;
    const numero = brut === null ? null : normaliserTelephone(brut);
    if ((brut !== null || m.actif) && numero === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['numero'],
        message: brut === null ? 'Numéro requis pour un moyen de paiement actif.' : 'Numéro de téléphone guinéen invalide.',
      });
      return z.NEVER;
    }
    return { type: m.type, numero, actif: m.actif };
  });

const moyensPaiementBody = z
  .object({
    moyens: z.array(moyen).min(1).max(3).refine(
      (l) => new Set(l.map((m) => m.type)).size === l.length,
      'Chaque type de paiement ne peut apparaître qu\'une fois.'
    ),
  })
  .strict();

module.exports = { majBoutiqueBody, slugBody, moyensPaiementBody };
