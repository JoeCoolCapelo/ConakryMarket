const { z } = require('zod');

const JOUR_MS = 24 * 60 * 60 * 1000;
const DUREE_MAX_JOURS = 90;
const MAX_PRODUITS = 50;

const date = z.string().datetime({ offset: true, message: 'Date invalide (format ISO attendu).' }).transform((v) => new Date(v));
const uuid = z.string().uuid('Identifiant invalide.');

const champs = {
  titre: z.string().trim().min(2, 'Le titre doit faire au moins 2 caractères.').max(60, 'Le titre ne peut pas dépasser 60 caractères.'),
  pourcentage: z.number({ invalid_type_error: 'Pourcentage invalide.' }).int('Le pourcentage doit être un entier.')
    .min(5, 'Le pourcentage doit être compris entre 5 et 90.').max(90, 'Le pourcentage doit être compris entre 5 et 90.'),
  portee: z.enum(['boutique', 'categorie', 'produits'], { message: 'Portée invalide.' }),
  categorie_id: uuid.nullable().optional(),
  produit_ids: z.array(uuid).max(MAX_PRODUITS, `Une promo couvre au plus ${MAX_PRODUITS} produits.`).optional(),
  debut: date.optional(),
  fin: date,
};

// Cohérence entre champs d'une promo complète (portee, categorie_id, produit_ids, debut, fin).
// Renvoie [{ champ, message }] ; utilisée à la création (zod) et à la modification (après fusion avec l'existant).
function erreursCoherence(p, maintenant) {
  const erreurs = [];
  const ajouter = (champ, message) => erreurs.push({ champ: `body.${champ}`, message });
  if (p.portee === 'categorie' && !p.categorie_id) ajouter('categorie_id', 'Choisissez une catégorie.');
  if (p.portee !== 'categorie' && p.categorie_id) ajouter('categorie_id', 'La catégorie ne s\'applique qu\'à la portée « catégorie ».');
  if (p.portee === 'produits' && (!p.produit_ids || p.produit_ids.length === 0)) ajouter('produit_ids', 'Choisissez au moins un produit.');
  if (p.fin <= p.debut) ajouter('fin', 'La fin doit être postérieure au début.');
  else if (p.fin - p.debut > DUREE_MAX_JOURS * JOUR_MS) ajouter('fin', `La durée ne peut pas dépasser ${DUREE_MAX_JOURS} jours.`);
  if (p.fin <= maintenant) ajouter('fin', 'La fin doit être dans le futur.');
  return erreurs;
}

const creerPromoBody = z.object(champs).strict().superRefine((p, ctx) => {
  const maintenant = new Date();
  const complete = { ...p, debut: p.debut || maintenant };
  for (const e of erreursCoherence(complete, maintenant)) {
    ctx.addIssue({ code: 'custom', path: e.champ.replace(/^body\./, '').split('.'), message: e.message });
  }
});

// Modification partielle : la cohérence est vérifiée par le service après fusion avec la promo existante.
const majPromoBody = z.object(champs).partial().strict();

const idParams = z.object({ id: uuid });

module.exports = { creerPromoBody, majPromoBody, idParams, erreursCoherence, MAX_PRODUITS };
