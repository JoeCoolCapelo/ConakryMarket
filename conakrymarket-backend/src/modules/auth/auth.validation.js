// Schémas zod du module auth (.strict() : champs inconnus refusés).
const { z } = require('zod');

// Email normalisé (trim + minuscules) avant validation, stockage et recherche.
const email = z.string().trim().toLowerCase().email('Email invalide').max(254);

const telephone = z.string().trim().regex(/^\+?[0-9 ()-]{6,30}$/, 'Téléphone invalide');

const inscription = z
  .object({
    nom: z.string().trim().min(2).max(100),
    email,
    telephone,
    // bcrypt ne considère que les 72 premiers octets.
    mot_de_passe: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(72),
    boutique: z
      .object({
        nom: z.string().trim().min(1).max(100),
        // Règles métier (format, mots réservés) vérifiées par validerSlug → SLUG_INVALIDE / SLUG_RESERVE.
        slug: z.string().trim().max(100).optional(),
        ville: z.string().trim().max(100).optional(),
      })
      .strict(),
  })
  .strict();

const connexion = z
  .object({
    email: z.string().trim().toLowerCase().email('Email invalide').max(254),
    mot_de_passe: z.string().min(1).max(200),
  })
  .strict();

// L'email n'est pas modifiable : .strict() le refuse (400 VALIDATION).
const modifierProfil = z
  .object({
    nom: z.string().trim().min(2).max(100).optional(),
    telephone: telephone.optional(),
  })
  .strict();

const changerMotDePasse = z
  .object({
    actuel: z.string().min(1).max(200),
    // bcrypt ne considère que les 72 premiers octets.
    nouveau: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(72),
  })
  .strict()
  .refine((d) => d.nouveau !== d.actuel, {
    path: ['nouveau'],
    message: "Le nouveau mot de passe doit être différent de l'actuel",
  });

const motDePasseOublie = z.object({ email }).strict();

const reinitialiserMotDePasse = z
  .object({
    jeton: z.string().min(1).max(200),
    mot_de_passe: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(72),
  })
  .strict();

const confirmerEmail = z.object({ jeton: z.string().min(1).max(200) }).strict();

const jeton2faChamp = z.string().min(1).max(1000);
const codeChamp = z.string().trim().min(6, 'Code requis').max(20);
const jeton2fa = z.object({ jeton_2fa: jeton2faChamp }).strict();
const codeAvecJeton2fa = z.object({ jeton_2fa: jeton2faChamp, code: codeChamp }).strict();
const code2fa = z.object({ code: codeChamp }).strict();
const desactiver2fa = z.object({ mot_de_passe: z.string().min(1).max(72), code: codeChamp }).strict();

module.exports = { inscription, connexion, modifierProfil, changerMotDePasse, motDePasseOublie, reinitialiserMotDePasse, confirmerEmail, jeton2fa, codeAvecJeton2fa, code2fa, desactiver2fa };
