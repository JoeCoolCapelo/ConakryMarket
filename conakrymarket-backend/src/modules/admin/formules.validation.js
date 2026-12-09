const { z } = require('zod');

const idParams = z.object({ id: z.string().uuid() });

// Prix en GNF : entier de 0 à 100 000 000, en nombre ou en chaîne de chiffres.
const prix = z.preprocess(
  (v) => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : v),
  z.number({ invalid_type_error: 'Entier attendu' }).int('Entier attendu').min(0).max(100000000)
);

const champs = {
  nom: z.string().trim().min(2).max(40),
  prix_mensuel: prix,
  prix_annuel: prix,
  max_produits: z.number().int().min(1).max(100000).nullable(),
  retirer_mention: z.boolean(),
  domaine_perso: z.boolean(),
  actif: z.boolean(),
  ordre: z.number().int().min(0).max(1000),
};

const creerBody = z
  .object({
    nom: champs.nom,
    prix_mensuel: champs.prix_mensuel,
    prix_annuel: champs.prix_annuel,
    max_produits: champs.max_produits,
    retirer_mention: champs.retirer_mention.optional(),
    domaine_perso: champs.domaine_perso.optional(),
    actif: champs.actif.optional(),
    ordre: champs.ordre.optional(),
  })
  .strict();

const modifierBody = z
  .object(champs)
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, { message: 'Aucun champ à modifier' });

module.exports = { idParams, creerBody, modifierBody };
