const { z } = require('zod');
const { normaliserTelephone } = require('../../core/telephone');

// '' = paiement désactivé ; sinon un téléphone valide, stocké normalisé.
const numero = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === '') return '';
    const n = normaliserTelephone(v);
    if (!n) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Numéro de téléphone invalide' });
    return n;
  });

// '' = ligne masquée dans le pied de page ; sinon un email valide, stocké en minuscules.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .refine((v) => v === '' || z.string().email().safeParse(v).success, { message: 'Adresse email invalide' });

const modifierBody = z
  .object({
    duree_essai_jours: z.number().int().min(1).max(90),
    seuil_alerte_jours: z.number().int().min(1).max(30),
    numero_orange_money_plateforme: numero,
    boutiques_vitrines: z
      .array(z.string().uuid())
      .max(12)
      .refine((a) => new Set(a).size === a.length, { message: 'Doublons interdits' }),
    contact_adresse: z.string().trim().max(200),
    contact_telephone: numero,
    contact_email: email,
    // Pages légales : texte simple (paragraphes, « ## » intertitre, « - » liste), jamais du HTML interprété.
    texte_conditions: z.string().trim().min(1, 'Le texte ne peut pas être vide').max(30000),
    texte_confidentialite: z.string().trim().min(1, 'Le texte ne peut pas être vide').max(30000),
  })
  .partial()
  .strict();

module.exports = { modifierBody };
