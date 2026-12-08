const { z } = require('zod');
const { nullable, pagination } = require('../../core/validation');

const MESSAGE_PRIX_BARRE = 'Le prix barré doit être supérieur au prix.';

// Entier JSON (pas de chaîne, pas de décimal) converti en BigInt pour les colonnes GNF.
const montant = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).transform((n) => BigInt(n));

const caracteristique = z
  .object({ nom: z.string().trim().min(1).max(50), valeur: z.string().trim().min(1).max(200) })
  .strict();

// Forme seulement : l'appartenance à la boutique (estImageDeLaBoutique) est vérifiée par le service.
const champs = {
  nom: z.string().trim().min(2).max(150),
  description: nullable(z.string().max(5000)),
  prix: montant,
  prix_barre: montant.nullable().optional(),
  stock: z.number().int().min(0).max(1000000),
  categorie_id: z.string().uuid().nullable().optional(),
  images: z.array(z.string().max(2048)).max(8),
  caracteristiques: z.array(caracteristique).max(30),
  actif: z.boolean(),
  mis_en_avant: z.boolean(),
};

// Règle contrôlée ici quand prix et prix_barre sont tous deux fournis ; le service la revérifie
// contre la valeur finale en PATCH.
const prixBarreCoherent = (d, ctx) => {
  if (d.prix_barre !== undefined && d.prix_barre !== null && d.prix !== undefined && d.prix_barre <= d.prix) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['prix_barre'], message: MESSAGE_PRIX_BARRE });
  }
};

const creerProduitBody = z
  .object({
    ...champs,
    images: champs.images.default([]),
    caracteristiques: champs.caracteristiques.default([]),
    actif: champs.actif.default(true),
    mis_en_avant: champs.mis_en_avant.default(false),
  })
  .strict()
  .superRefine(prixBarreCoherent);

const majProduitBody = z
  .object(Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, v.optional()])))
  .strict()
  .superRefine(prixBarreCoherent);

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  categorie_id: z.string().uuid().optional(),
  actif: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  ...pagination(20, 100),
});

module.exports = { creerProduitBody, majProduitBody, idParams, listeQuery, MESSAGE_PRIX_BARRE };
