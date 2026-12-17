# Vérification de l'email à l'inscription — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** une boutique n'est visible du public qu'une fois l'email de son propriétaire confirmé ; le vendeur garde l'accès à son tableau de bord.

**Architecture:** colonnes de vérification sur `utilisateurs` (même schéma de jeton haché que la réinitialisation), deux routes auth, règle de disponibilité étendue dans `evaluerDisponibilite`, bandeau + page de confirmation côté site.

**Tech Stack:** Express, Prisma 6 / PostgreSQL, Zod 4, Jest + supertest ; React 18, Redux Toolkit, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-verification-email-design.md`

## Global Constraints

- Jeton : `randomBytes(32).toString('base64url')`, seul `sha256` hex stocké ; lien `/confirmer-email#<jeton>` ; validité 48 h.
- Renvoi : au plus 1 envoi toutes les 2 min et 5 par 24 h (comptés sur `notifications.type = 'auth.confirmation_email'`).
- Comptes existants et seed/démo : confirmés. Jamais `prisma migrate reset` ; migration écrite à la main.
- Tous les textes en français ; `npm test` (backend) et `npx vitest run` (frontend) au vert.

## Review Focus

- Lien cliqué deux fois : le second clic dit clairement que le lien n'est plus valable (pas d'erreur 500).
- Vendeur connecté qui confirme dans le même navigateur : le bandeau disparaît sans se reconnecter.
- Boutique suspendue ET non confirmée : reste indisponible, message « en préparation » prioritaire seulement si l'email n'est pas confirmé.
- Suivi de commande : reste lisible même si la boutique est « en préparation ».
- Renvoi alors que déjà confirmé : 200 sans email.

---

### Task 1: Données, jeton et routes de confirmation (serveur)

**Files:** `prisma/schema.prisma`, nouvelle migration `prisma/migrations/20261217150000_verification_email/migration.sql`, `prisma/demo/creerDemo.js`, `prisma/seed.js` (si crée des utilisateurs), `src/modules/auth/{auth.service,auth.controller,auth.routes,auth.validation}.js`, `src/modules/notifications/{evenements,modeles}.js`, `tests/helpers/factories.js`, test `tests/modules/auth.verificationEmail.test.js`.

**Produces:** `Utilisateur.email_verifie_le DateTime?`, `verif_email_hash String?`, `verif_email_expire DateTime?` ; le compte renvoyé (inscription/connexion/moi/profil) porte `email_verifie: boolean` ; `POST /api/auth/confirmer-email {jeton}` ; `POST /api/auth/renvoyer-confirmation` (protect) ; événement `confirmationEmail(db, {utilisateur_id, nom, jeton})` type `auth.confirmation_email`, sensible ; `bienvenue` reçoit `jeton` et son bouton devient « Confirmer mon adresse ».

- [ ] Tests : inscription → `email_verifie: false`, email de bienvenue sensible contenant `/confirmer-email#` ; confirmer avec le jeton → 200 puis `moi` → `email_verifie: true` ; second appel → 400 `LIEN_INVALIDE` ; jeton expiré → 400 ; renvoyer → 200 + notification `auth.confirmation_email` ; renvoi immédiat → 429 ; déjà confirmé → 200 sans notification ; connexion d'un compte usine (factory) → `email_verifie: true`.
- [ ] Implémenter ; migration : `ALTER TABLE` + `UPDATE utilisateurs SET email_verifie_le = cree_le`. Factory : `email_verifie_le: new Date()` par défaut (surchargeable à `null`).
- [ ] `npm test` vert ; commit.

### Task 2: Boutique « en préparation » (serveur)

**Files:** `src/middlewares/resolveBoutique.js`, `src/middlewares/gardeVitrine.js`, `src/modules/public/apercuBoutique.service.js`, `src/modules/vitrine/boutique.service.js`, test `tests/modules/vitrine.preparation.test.js`.

**Produces:** `evaluerDisponibilite` renvoie `{ boutique, disponible, en_preparation }` ; `en_preparation = proprietaire non confirmé` ; `disponible` faux si `en_preparation` ; la réponse `GET /api/vitrine/:slug` contient `en_preparation`.

- [ ] Tests : propriétaire non confirmé → infos `disponible:false, en_preparation:true`, produits → 403 `BOUTIQUE_INDISPONIBLE`, suivi lisible ; après confirmation → disponible.
- [ ] Implémenter (charger `proprietaire: { select: { email_verifie_le: true } }` là où la boutique est lue par slug).
- [ ] `npm test` vert ; commit.

### Task 3: Site — bandeau, renvoi, page de confirmation, vitrine

**Files:** `src/layouts/DashboardLayout.jsx` (bandeau), `src/services/auth.js` (ou équivalent : `confirmerEmail`, `renvoyerConfirmation`), `src/store/authSlice.js` (action `emailConfirme`), nouvelle page `src/pages/ConfirmerEmail.jsx` + route `/confirmer-email`, `src/pages/vitrine/Indisponible.jsx` (variante « Boutique en préparation »), tests Vitest.

- [ ] Tests : bandeau visible si `utilisateur.email_verifie === false`, bouton renvoi → message « Email envoyé », 429 → message d'attente ; page confirmation succès → « Adresse confirmée » et `emailConfirme` dispatché ; échec → message lien invalide ; vitrine `en_preparation` → « Boutique en préparation ».
- [ ] Implémenter ; `npx vitest run` vert ; build ; vérification navigateur ; commit.
