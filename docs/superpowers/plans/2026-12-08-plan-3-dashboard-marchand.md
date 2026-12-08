# Plan 3 — API du dashboard marchand (backend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exposer l'API protégée `/api/marchand` qui permet au propriétaire d'une boutique de gérer réglages, moyens de paiement, images, catégories, produits, commandes (statuts, annulation avec remise en stock), clients, avis et statistiques. Le plan ajoute aussi l'expiration automatique des commandes `nouvelle` après 72 h et la mise à jour du profil marchand.

**Architecture:** Un routeur `src/modules/marchand/marchand.routes.js` applique une seule fois la chaîne `protect → authorize('marchand') → resolveBoutiqueFromUser → gardeAbonnement` (plan 1), puis monte un sous-routeur par module métier (`boutiques`, `categories`, `produits`, `commandes`, `clients`, `avis`, `stats`). Toute donnée de boutique est lue et écrite sous RLS via `withBoutique(req.boutique.id, …)`. Ces modules n'importent jamais `prismaAdmin`. Les seules exceptions sont le profil (module `auth`, déjà dans l'allowlist) et la tâche d'expiration (`src/jobs/`, déjà dans l'allowlist). Le frontend n'est pas dans ce plan (plan 7).

**Tech Stack:** Express 4, Prisma 6 (JS), PostgreSQL 16 (RLS), zod 3, multer 1.4 (mémoire), cloudinary 2, Jest 30 + Supertest 7.

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md` (§6.4 dont l'expiration à 72 h, §6.5 limites de formule, §6.6, §7.1, §7.2, §7.3, §7.5, §7.7, §7.9).

**Base de code :** plans 1 et 2 livrés sur la branche `refonte/multi-boutiques`. À lire avant de coder :
- `src/app.js`, `src/core/{errors,config,telephone}.js`, `src/core/db/tenant.js` (règles d'usage dans l'en-tête) ;
- `src/middlewares/{auth,resolveBoutique,gardeAbonnement,validate,rateLimit}.js` ;
- `src/modules/boutiques/{slug,statut}.js` ;
- `src/modules/vitrine/{catalogue.service,commande.service,suivi.service,vitrine.validation}.js` (modèles de style : services testables, contrôleur mince `handler`, `produitsVisiblesWhere`) ;
- `prisma/schema.prisma` et `tests/helpers/{db,factories}.js` ;
- les sections « Notes héritées » (fin du plan 1) et « Notes pour les plans suivants » (fin du plan 2).

## Global Constraints

- Toutes les contraintes globales des plans 1 et 2 restent en vigueur :
  - messages d'API en français ;
  - GNF en `BigInt` ;
  - format d'erreur `{ status, code, message, details? }` ;
  - erreurs de validation `400 VALIDATION` avec `erreurs[]` ;
  - commandes `npm` dans `conakrymarket-backend/` ;
  - jamais `prisma migrate reset` ni la variable de consentement IA de Prisma.
- Aucun `boutique_id` ne vient du corps, de la query ou des paramètres. Chaque identifiant d'URL ou de corps est combiné avec `boutique_id: req.boutique.id`. Un identifiant d'une autre boutique, ou inexistant, répond `404 <RESSOURCE>_INTROUVABLE` (dans le corps : `400 CATEGORIE_INTROUVABLE`). Il ne modifie jamais rien.
- `src/modules/{marchand,boutiques,categories,produits,commandes,clients,avis,stats}/**` n'importent pas `prismaAdmin`. L'allowlist de `tests/db/imports.test.js` ne change pas.
- **Clés étrangères `NoAction`.** Avant de supprimer un parent, mettre explicitement à `null` les colonnes concernées, avec `updateMany … data: { x_id: null }` et jamais `disconnect`. Cela vaut pour `produits.categorie_id` (suppression de catégorie) et `commande_articles.produit_id` (suppression de produit).
- **Statuts de commande.** L'ordre est `nouvelle(0) < confirmee(1) < payee(2) < livree(3)` :
  - on peut aller vers tout statut d'ordre supérieur, donc sauter des étapes ;
  - `annulee` est possible depuis `nouvelle`, `confirmee` ou `payee` ;
  - `livree` et `annulee` sont définitifs ;
  - toute autre transition, y compris vers le même statut, répond `409 TRANSITION_INVALIDE`.
- **Changement de statut atomique.** Il passe par `updateMany({ where: { id, boutique_id, statut: ancien } })`. Si aucune ligne n'est touchée, la réponse est `409 STATUT_CONFLIT`.
- **Historique.** `commande_historique.par` vaut l'id de l'utilisateur pour le marchand, `'systeme'` pour l'expiration automatique et `'client'` à la création (déjà fait au plan 2).
- **Verrous.** L'annulation verrouille les lignes `produits` dans l'ordre croissant des `produit_id` (`SELECT … ORDER BY id FOR UPDATE`) et ne verrouille jamais la ligne `boutiques`.
- **Expiration.** Une commande `nouvelle` dont `cree_le` est antérieur de plus de `config.commandes.expirationHeures` (env `COMMANDE_EXPIRATION_HEURES`, défaut **72**) est annulée par le système. Les boutiques bloquées, ou suspendues selon `calculerStatut` (et pas seulement le statut stocké), sont ignorées.
- **Pagination marchand.** `page` ≥ 1 (maximum 1 000 000) ; `par_page` vaut 20 par défaut, 100 au maximum.
- **Images.**
  - Envoi : un seul fichier par requête, champ `image`, au format `image/jpeg`, `image/png` ou `image/webp`, de 5 Mo maximum. Les fichiers vont dans le dossier Cloudinary `conakrymarket/boutiques/<boutique_id>`.
  - URL acceptées : seulement `https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/image/upload/…`, et uniquement si le chemin contient `/conakrymarket/boutiques/<boutique_id>/`. Les autres URL sont refusées en `400 IMAGE_INVALIDE`.
- **Limite de formule.** Elle compte **tous** les produits de la boutique, actifs ou non. Une formule nulle, ou un `max_produits` nul, veut dire « illimité ».

## Review Focus

1. **Le marchand annule une commande à l'instant où la tâche d'expiration l'annule aussi.** Le stock n'est remis qu'une fois, une seule ligne `annulee` apparaît dans l'historique, et l'appel perdant reçoit un 409 (`STATUT_CONFLIT` ou `TRANSITION_INVALIDE` selon le moment) côté marchand ou est ignoré (côté tâche). Test dans la Task 7.
2. **Annuler une commande dont un produit a été supprimé depuis** (`produit_id` null). L'annulation réussit, les autres lignes retrouvent leur stock, et rien ne plante. Test dans la Task 6.
3. **Deux créations de produit simultanées alors qu'il reste une place dans la formule.** Exactement une réussit (201), l'autre reçoit 403 `LIMITE_FORMULE`, et le nombre de produits ne dépasse jamais `max_produits`. Test dans la Task 5.
4. **La boutique A envoie des identifiants appartenant à B** : `categorie_id` dans le corps, une URL d'image du dossier de B, ou l'id d'une commande, d'un client ou d'un avis de B dans l'URL. Résultat attendu : 400 ou 404, et rien ne change chez B. Tests dans les Tasks 3, 4, 5, 6 et 8.
5. **Changement de slug vers un slug déjà pris, réservé, ou tapé avec majuscules et espaces** (`"  Ma-Boutique "`). Le slug est rogné et mis en minuscules avant validation. Les réponses sont 409 `SLUG_PRIS` ou 400 `SLUG_RESERVE` / `SLUG_INVALIDE`, et l'ancien lien `/api/vitrine/<ancien>` répond 404 après un changement réussi. Tests dans la Task 1.

---

### Task 1: Routeur marchand, boutique, réglages, slug et moyens de paiement

**Files:**
- Create: `src/core/http.js`, `src/core/validation.js`, `src/modules/marchand/marchand.routes.js`, `src/modules/boutiques/{boutique.routes,boutique.controller,boutique.service,boutique.validation}.js`, `prisma/migrations/20261208120000_slug_marchand/migration.sql`, `tests/modules/marchand.boutique.test.js`
- Modify: `src/app.js`, `src/modules/vitrine/vitrine.validation.js` (importe `pagination` depuis `core/validation`), `tests/helpers/factories.js`, `tests/db/rls.test.js`

**Interfaces:**
- Produces: `handler(fn: (req) => Promise<object>, statut = 200)` dans `src/core/http.js`. Le contrôleur mince renvoie `res.status(statut).json(await fn(req))` et transmet les erreurs à `next`. Les nouveaux modules l'utilisent ; le contrôleur vitrine n'est pas modifié.
- Produces: dans `src/core/validation.js`, `entier(min, max?)`, `pagination(parPageDefaut, parPageMax)` (déplacés depuis `vitrine.validation.js`, comportement identique) et `nullable(schema)`. `nullable` est un preprocess : la chaîne rognée vide devient `null` (effacer un champ), `undefined` reste absent, sinon la valeur est rognée puis validée par `schema.nullable().optional()`.
- Produces: `creerRoutesMarchand()` dans `marchand.routes.js`, monté sur `/api/marchand` dans `createApp`. La chaîne commune est appliquée par `router.use(...)` puis `router.use('/boutique', creerRoutesBoutique())`. Les tâches suivantes y ajoutent leur sous-routeur.
- Produces: la fabrique de test `jetonMarchand(utilisateur) → string` (Bearer) dans `tests/helpers/factories.js`.
- Produces: la migration `GRANT UPDATE (slug) ON boutiques TO app_user;` (SQL écrit à la main, sans changement de schéma Prisma).
- Produces: les routes suivantes.
  - `GET /api/marchand/boutique` renvoie `{ boutique, lien, formule, moyens_paiement, compteurs }` :
    - `boutique` : les champs de `CHAMPS_PUBLICS` du plan 2, plus `statut`, `date_fin_essai` et `date_fin_abonnement` ;
    - `lien` : `/b/<slug>` ;
    - `formule` : `{ nom, max_produits } | null` ;
    - `moyens_paiement` : tous les moyens, actifs ou non, triés par type ;
    - `compteurs` : `{ commandes_nouvelles, produits }`.
  - `PATCH /api/marchand/boutique` accepte les champs suivants et renvoie le même objet que le `GET`. Un corps vide est accepté et ne change rien.

    | Champ | Validation |
    |---|---|
    | `nom` | 1 à 100 caractères |
    | `description` | 1 000 caractères maximum, nullable |
    | `couleur_principale` | `^#[0-9a-fA-F]{6}$` |
    | `telephone`, `whatsapp` | normalisés par `normaliserTelephone`, nullables ; un numéro invalide donne `400 VALIDATION` |
    | `adresse` | 200 caractères maximum, nullable |
    | `ville` | 100 caractères maximum, nullable |
    | `logo_url`, `banniere_url` | nullables, vérifiés par `estImageDeLaBoutique` (Task 3) ; d'ici là, accepter `null` uniquement |

  - `PATCH /api/marchand/boutique/slug` reçoit `{ slug }`, rogné et mis en minuscules, puis vérifié par `validerSlug`. Il répond 400 `SLUG_INVALIDE` ou `SLUG_RESERVE`, ou 409 `SLUG_PRIS` (P2002). En cas de succès : `{ slug, lien }`. Un slug identique à l'actuel répond 200 sans écriture.
  - `PUT /api/marchand/boutique/moyens-paiement` remplace l'ensemble des moyens de paiement (deleteMany + createMany dans la même transaction) et renvoie `{ moyens_paiement }`. Le corps est `{ moyens: [{ type, numero?, actif }] }`, avec ces règles :
    - de 1 à 3 éléments, chaque type au plus une fois, sinon `400 VALIDATION` ;
    - `orange_money` et `mtn_momo` exigent un `numero` normalisé quand ils sont actifs ;
    - `numero` est ignoré et stocké à `null` pour `especes_livraison`.

- [ ] **Step 1: Écrire les tests qui échouent** dans `tests/modules/marchand.boutique.test.js`.
  - Sans jeton → 401. Jeton d'un `admin` → 403 `ACCES_INTERDIT`.
  - Boutique suspendue (`date_fin_essai` passée) → 403 `BOUTIQUE_SUSPENDUE` sur `GET /boutique`.
  - `GET` renvoie `lien === '/b/' + slug`, `compteurs.commandes_nouvelles` compte uniquement les commandes `nouvelle` de **cette** boutique (une commande `nouvelle` chez B n'est pas comptée), et `formule.max_produits === 30` pour Starter.
  - `PATCH` `{ nom: 'Chez Awa', telephone: '621 23 45 67', description: '' }` → `telephone === '+224621234567'`, `description === null`, la valeur est persistée en base, et la boutique B n'est pas modifiée.
  - `PATCH` avec un champ hors liste (`statut`, `slug`, `boutique_id`) → 400 `VALIDATION`.
  - Slug :
    - `'  Ma-Boutique '` → 200 `{ slug: 'ma-boutique' }`, `/api/vitrine/<ancien>` → 404 et `/api/vitrine/ma-boutique` → 200 ;
    - slug de B → 409 `SLUG_PRIS` ;
    - `'admin'` → 400 `SLUG_RESERVE` ;
    - `'a'` → 400 `SLUG_INVALIDE`.
  - Moyens de paiement :
    - `[{ type: 'orange_money', numero: '00224 620 00 00 01', actif: true }, { type: 'especes_livraison', actif: true }]` → 2 moyens, numéro `+224620000001` ;
    - `orange_money` actif sans numéro → 400 ;
    - type en double → 400 ;
    - les moyens de B ne changent pas.
  - Dans `tests/db/rls.test.js` : sous `withBoutique(A)`, `UPDATE boutiques SET slug` réussit sur A, touche 0 ligne sur B, et `UPDATE … SET statut` lève toujours une erreur de permission.
- [ ] **Step 2: Lancer** `npx jest tests/modules/marchand.boutique.test.js tests/db/rls.test.js -i`. Attendu : échecs (404 `ROUTE_INTROUVABLE`, permission refusée sur `slug`).
- [ ] **Step 3: Implémenter.**
  - Écrire la migration, puis lancer `npx prisma migrate deploy` (base de test via `.env.test`).
  - Vérifier l'absence de dérive avec `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW" --exit-code`. Si cette vérification n'est pas disponible, `migrate deploy` suffit, puisque le schéma Prisma ne change pas.
  - Écrire les services sous `withBoutique`, puis le routeur.
- [ ] **Step 4: Lancer** les tests de la Task 1, puis `tests/modules/vitrine.*.test.js` (non-régression de `pagination`). Attendu : PASS.
- [ ] **Step 5: Commit** `feat(marchand): routeur protégé, réglages boutique, slug et moyens de paiement`.

### Task 2: Profil et mot de passe du marchand

**Files:**
- Modify: `src/modules/auth/{auth.routes,auth.controller,auth.service,auth.validation}.js`
- Test: `tests/modules/auth.test.js` (ajout)

**Interfaces:**
- Produces: `PATCH /api/auth/moi` (`protect`) accepte `{ nom?: 2–100 caractères, telephone?: même regex qu'à l'inscription }` (strict) et renvoie `{ user }` avec le même `select` que `moi`. L'email n'est pas modifiable.
- Produces: `POST /api/auth/mot-de-passe` (`protect` + `creerLimiteurConnexion()`) reçoit `{ actuel, nouveau }` (`nouveau` de 8 à 72 caractères, différent de `actuel`) et renvoie `{ message: 'Mot de passe modifié.' }`. Un mot de passe actuel faux répond `400 MOT_DE_PASSE_INCORRECT`, et non 401, pour que le frontend ne déconnecte pas l'utilisateur.

- [ ] **Step 1: Tests qui échouent.**
  - Modification du nom → persisté.
  - `email` dans le corps → 400 `VALIDATION`.
  - Mauvais mot de passe actuel → 400 `MOT_DE_PASSE_INCORRECT`, et le hash est inchangé.
  - Changement réussi → `POST /api/auth/connexion` fonctionne avec le nouveau mot de passe et échoue (401) avec l'ancien.
  - `nouveau === actuel` → 400.
- [ ] **Step 2: Lancer** `npx jest tests/modules/auth.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter** dans `auth.service.js` (`prismaAdmin`, `hacherMotDePasse` et `verifierMotDePasse` existent).
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(auth): modification du profil et du mot de passe`.

### Task 3: Téléversement d'images (Cloudinary)

**Files:**
- Create: `src/core/images.js`, `src/middlewares/upload.js`, `tests/modules/marchand.images.test.js`, `tests/core/images.test.js`
- Modify: `src/core/config.js`, `.env.example`, `.env.test` (ajouter `CLOUDINARY_CLOUD_NAME=cm-test`), `src/modules/boutiques/{boutique.routes,boutique.validation}.js`

**Interfaces:**
- Produces: `config.cloudinary = { cloudName, apiKey, apiSecret }`, lus depuis l'environnement, **facultatifs** (chaînes vides par défaut).
- Produces, dans `src/core/images.js` :
  - `imagesConfigurees(): boolean`, vrai si les trois valeurs sont présentes ;
  - `televerserImage(buffer: Buffer, { dossier: string }): Promise<{ url, public_id }>`, qui appelle `cloudinary.v2.uploader.upload_stream` avec `{ folder: dossier, resource_type: 'image' }` et renvoie `secure_url` ;
  - `dossierBoutique(boutiqueId) → 'conakrymarket/boutiques/' + boutiqueId` ;
  - `estImageDeLaBoutique(url: string, boutiqueId: string): boolean`, qui suit la règle des Global Constraints et analyse l'URL avec `new URL`, sans regex sur la chaîne entière.
  
  Les appelants passent par l'objet module (`images.televerserImage(...)`) pour que les tests puissent faire `jest.spyOn`.
- Produces: `uploadImage` dans `src/middlewares/upload.js`, un `multer({ storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single('image')` enveloppé pour traduire les erreurs :
  - `LIMIT_FILE_SIZE` → `413 IMAGE_TROP_LOURDE` ;
  - autre erreur multer → `400 IMAGE_INVALIDE` ;
  - type MIME non autorisé → `400 IMAGE_FORMAT`.
- Produces: `POST /api/marchand/images`, qui renvoie `201 { url }`. Sans fichier : `400 IMAGE_MANQUANTE`. Sans Cloudinary configuré : `503 IMAGES_INDISPONIBLES`.
- Produces: `logo_url` et `banniere_url` du `PATCH /boutique` acceptent désormais une URL qui passe `estImageDeLaBoutique`, sinon `400 IMAGE_INVALIDE`.

- [ ] **Step 1: Tests qui échouent.**
  - `estImageDeLaBoutique` :
    - `true` pour `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/<A>/x.jpg` ;
    - `false` pour le dossier de B, le protocole `http:`, un autre cloud, un autre hôte (`https://evil.com/cm-test/...`), `javascript:` et une chaîne quelconque.
  - Route, avec `jest.spyOn(images, 'imagesConfigurees').mockReturnValue(true)` et `jest.spyOn(images, 'televerserImage').mockResolvedValue({ url: '<url A>', public_id: 'p' })` :
    - PNG de 1 Ko → 201, et `televerserImage` est appelé avec `{ dossier: 'conakrymarket/boutiques/<A>' }` ;
    - `text/plain` → 400 `IMAGE_FORMAT` ;
    - 6 Mo → 413 ;
    - sans fichier → 400 `IMAGE_MANQUANTE` ;
    - sans mock de `imagesConfigurees` → 503.
  - `PATCH /boutique` : `logo_url` du dossier de B → 400 `IMAGE_INVALIDE` ; `logo_url` du dossier de A → 200.
- [ ] **Step 2: Lancer** `npx jest tests/core/images.test.js tests/modules/marchand.images.test.js tests/modules/marchand.boutique.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Les anciennes images ne sont pas supprimées de Cloudinary en V1.
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(marchand): téléversement d'images Cloudinary par boutique`.

### Task 4: Catégories

**Files:**
- Create: `src/modules/categories/{categorie.routes,categorie.controller,categorie.service,categorie.validation}.js`, `src/core/slugLocal.js`, `tests/modules/marchand.categories.test.js`
- Modify: `src/modules/marchand/marchand.routes.js`

**Interfaces:**
- Produces: `slugLocalLibre(tx, modele: 'categorie' | 'produit', boutiqueId, texte): Promise<string>` dans `src/core/slugLocal.js`.
  - Le slug de base est `slugifier(texte)` ; s'il est vide, ce sera `'categorie'` ou `'produit'`.
  - En cas de collision dans la même boutique, on essaie `-2`, `-3`, … en une seule requête `startsWith`, comme `trouverSlugLibre`.
  - Longueur maximale : 80 caractères.
- Produces: les routes sous `/api/marchand/categories` :
  - `GET /` renvoie `{ categories: [{ id, nom, slug, ordre, image_url, nb_produits }] }`, trié par `ordre` puis `nom`. `nb_produits` compte tous les produits de la catégorie.
  - `POST /` reçoit `{ nom: 1–80, ordre?: entier 0–10000, image_url?: nullable + estImageDeLaBoutique }` et renvoie 201 `{ categorie }`. Le slug est généré.
  - `PATCH /:id` accepte les mêmes champs, tous facultatifs. Le slug ne change pas.
  - `DELETE /:id` répond 204. Les produits de la catégorie passent d'abord à `categorie_id = null`.
  - Id inconnu ou d'une autre boutique → `404 CATEGORIE_INTROUVABLE`. Un `:id` qui n'est pas un UUID → `400 VALIDATION`.

- [ ] **Step 1: Tests qui échouent.**
  - Deux catégories `« Pagnes »` → slugs `pagnes` et `pagnes-2`. La même catégorie chez B garde `pagnes`.
  - `DELETE` d'une catégorie contenant 2 produits → 204, les produits existent toujours avec `categorie_id === null`.
  - `PATCH` et `DELETE` sur la catégorie de B → 404, et la catégorie de B est intacte.
  - `GET` ne liste pas les catégories de B.
- [ ] **Step 2: Lancer** `npx jest tests/modules/marchand.categories.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(marchand): gestion des catégories`.

### Task 5: Produits et limite de formule

**Files:**
- Create: `src/modules/produits/{produit.routes,produit.controller,produit.service,produit.validation}.js`, `tests/modules/marchand.produits.test.js`
- Modify: `src/modules/marchand/marchand.routes.js`

**Interfaces:**
- Consumes: `produitsVisiblesWhere(tx, boutique)` (plan 2), `slugLocalLibre`, `estImageDeLaBoutique`, `pagination`, `nullable`.
- Produces: le schéma `produitBody` (strict).

  | Champ | Validation |
  |---|---|
  | `nom` | 2 à 150 caractères |
  | `description` | 5 000 caractères maximum, nullable |
  | `prix` | entier JSON de 0 à `Number.MAX_SAFE_INTEGER`, converti en `BigInt` |
  | `prix_barre` | même règle, nullable ; s'il est présent, il doit être strictement supérieur à `prix` (message « Le prix barré doit être supérieur au prix. ») |
  | `stock` | entier de 0 à 1 000 000 |
  | `categorie_id` | UUID, nullable |
  | `images` | tableau de 8 URL maximum, chacune vérifiée par `estImageDeLaBoutique`, sinon `400 IMAGE_INVALIDE` |
  | `caracteristiques` | tableau de 30 éléments maximum, chacun `{ nom: 1–50, valeur: 1–200 }` |
  | `actif` | booléen, `true` par défaut |
  | `mis_en_avant` | booléen, `false` par défaut |

  En `PATCH`, tous les champs sont facultatifs. La règle sur `prix_barre` se vérifie alors contre la valeur finale, c'est-à-dire après fusion avec la ligne en base.
- Produces: les routes sous `/api/marchand/produits` :
  - `GET /?q&categorie_id&actif=true|false&page&par_page` renvoie `{ produits, total, page, par_page }`. Chaque produit porte `visible_en_vitrine: boolean`, calculé avec `produitsVisiblesWhere`. Tri par `cree_le` décroissant.
  - `GET /:id`.
  - `POST /` renvoie 201 `{ produit }`. Le slug est généré une fois pour toutes et ne change pas quand on renomme le produit.
  - `PATCH /:id`.
  - `DELETE /:id` répond 204 :
    1. `commande_articles.produit_id` passe à `null` ;
    2. le produit est supprimé (ses avis partent en cascade).
  - `categorie_id` d'une autre boutique ou inexistant → `400 CATEGORIE_INTROUVABLE`.
- Produces: la limite de formule, dans la transaction de `POST` et avant l'insertion :
  1. `SELECT id FROM boutiques WHERE id = $b FOR UPDATE`, ce qui sérialise les créations concurrentes d'une même boutique ;
  2. relecture de `formule_id` et `max_produits` ;
  3. `count` des produits ;
  4. si le nombre atteint `max_produits` : `403 LIMITE_FORMULE`, avec le message « Votre formule permet <n> produits. Passez à une formule supérieure pour en ajouter. » et `details: { max_produits: n }`.

- [ ] **Step 1: Tests qui échouent.**
  - `POST` valide → 201, `prix` renvoyé comme nombre, `slug` généré.
  - `prix_barre` ≤ `prix` → 400. `prix: 1.5` → 400.
  - `categorie_id` de B → 400 `CATEGORIE_INTROUVABLE`. Image du dossier de B → 400 `IMAGE_INVALIDE`.
  - Formule Starter (`max_produits` 30) avec 29 produits, puis deux `POST` en `Promise.all` → statuts triés `[201, 403]`, et le décompte final vaut 30.
  - Formule `max_produits` 2 avec 3 produits existants (rétrogradation) : `GET` → le plus récent a `visible_en_vitrine === false`.
  - `DELETE` d'un produit présent dans une commande → 204, la ligne de commande garde son nom et son prix, avec `produit_id === null`.
  - `GET`, `PATCH` et `DELETE` sur un produit de B → 404 `PRODUIT_INTROUVABLE`.
- [ ] **Step 2: Lancer** `npx jest tests/modules/marchand.produits.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(marchand): gestion des produits et limite de formule`.

### Task 6: Commandes — liste, détail, statut et annulation

**Files:**
- Create: `src/modules/commandes/{commande.routes,commande.controller,commande.service,commande.validation,transitions}.js`, `tests/modules/marchand.commandes.test.js`, `tests/modules/transitions.test.js`
- Modify: `src/modules/marchand/marchand.routes.js`, `tests/helpers/factories.js`

**Interfaces:**
- Produces: `transitionAutorisee(de: StatutCommande, vers: StatutCommande): boolean` dans `transitions.js` (fonction pure, règles des Global Constraints).
- Produces: `changerStatut(boutiqueId: string, commandeId: string, vers: StatutCommande, { par: string, attendu?: StatutCommande }): Promise<{ commande }>` dans `commande.service.js`. Tout se passe dans une seule transaction `withBoutique` :
  1. lire la commande (sinon `404 COMMANDE_INTROUVABLE`) ;
  2. vérifier `attendu` s'il est fourni (sinon `409 STATUT_CONFLIT`) ;
  3. vérifier `transitionAutorisee` (sinon `409 TRANSITION_INVALIDE`) ;
  4. faire `updateMany` sur `{ id, boutique_id, statut: actuel }`, qui doit toucher une ligne (sinon `409 STATUT_CONFLIT`) ;
  5. insérer l'historique `{ statut: vers, par }` ;
  6. si `vers === 'annulee'` :
     - verrouiller les produits encore existants de la commande, dans l'ordre des id ;
     - `UPDATE produits SET stock = stock + q` pour chaque ligne où `produit_id` n'est pas null ;
     - si `client_id` est présent : `UPDATE clients_boutique SET nb_commandes = GREATEST(nb_commandes - 1, 0), total_achats = GREATEST(total_achats - montant, 0)` ;
  7. point d'accroche du plan 6, laissé en commentaire : `// plan 6 : notifier commande.statut_change`.
- Produces: la fabrique `creerCommande(boutiqueId, { statut?, articles: [{ produit, quantite }], client?, cree_le? })` dans `tests/helpers/factories.js`. Elle passe par `prismaAdmin`, crée la commande, ses articles et la fiche client, consomme `prochain_numero_commande`, et **décrémente le stock** comme le ferait une vraie commande.
- Produces: les routes sous `/api/marchand/commandes` :
  - `GET /?statut&q&page&par_page` renvoie `{ commandes, total, page, par_page }`. Chaque élément est `{ id, numero, reference, client_nom, client_telephone, montant_total, mode_paiement, statut, cree_le }`, trié par `cree_le` décroissant. `q` cherche dans `client_nom` et `client_telephone` (insensible à la casse) ; s'il suit le format `CMD-\d+` ou ne contient que des chiffres, il cherche le numéro exact.
  - `GET /:id` renvoie `{ commande }` avec le snapshot client, `articles[]`, `historique[]` (trié par date croissante), `reference` et `lien_suivi`.
  - `PATCH /:id/statut` reçoit `{ statut }` et appelle `changerStatut(…, { par: req.user.id })`.

- [ ] **Step 1: Tests qui échouent.**
  - `transitionAutorisee` : table complète des 25 couples. Par exemple `nouvelle→livree` true, `payee→confirmee` false, `livree→annulee` false, `annulee→nouvelle` false, `payee→annulee` true.
  - `PATCH` `nouvelle → livree` → 200, l'historique a 2 lignes et la seconde a `par === marchand.id`.
  - `livree → annulee` → 409 `TRANSITION_INVALIDE`.
  - Annulation d'une commande de 3 unités de P (stock 10 → 7) → stock 10, et la fiche client passe de `nb_commandes` 1 à 0 avec `total_achats` à 0.
  - Annulation alors qu'un des deux produits a été supprimé → 200, l'autre produit retrouve son stock.
  - Deux `PATCH` `annulee` simultanés → statuts `[200, 409]`, stock remis une seule fois, une seule ligne `annulee` dans l'historique.
  - Commande de B → 404 sur `GET` et `PATCH`.
  - `GET ?statut=nouvelle` ne liste que celles-là.
  - `GET ?q=CMD-0002` trouve la commande n°2.
- [ ] **Step 2: Lancer** `npx jest tests/modules/transitions.test.js tests/modules/marchand.commandes.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(marchand): commandes, changement de statut et annulation avec remise en stock`.

### Task 7: Expiration automatique des commandes et planificateur

**Files:**
- Create: `src/jobs/expirationCommandes.js`, `src/jobs/planificateur.js`, `tests/jobs/expirationCommandes.test.js`, `tests/jobs/planificateur.test.js`
- Modify: `src/core/config.js`, `.env.example`, `server.js`

**Interfaces:**
- Consumes: `changerStatut(…, { par: 'systeme', attendu: 'nouvelle' })` (Task 6), `calculerStatut` et `lireReglage('seuil_alerte_jours')` (plan 1).
- Produces: `config.commandes.expirationHeures` (env `COMMANDE_EXPIRATION_HEURES`, défaut 72) et `config.tachesActives` (env `TACHES_ACTIVES`, faux si la valeur est `'false'` ou si `NODE_ENV === 'test'`).
- Produces: `expirerCommandes(maintenant = new Date()): Promise<{ expirees: number, ignorees: number }>` dans `expirationCommandes.js` :
  1. via `prismaAdmin`, lire au plus 500 commandes `nouvelle` dont `cree_le < maintenant - expirationHeures`, avec les champs de leur boutique (`bloquee_par_admin`, `date_fin_essai`, `date_fin_abonnement`), triées par `cree_le` ;
  2. ignorer celles dont la boutique est bloquée ou `calculerStatut(…) === 'suspendue'` ;
  3. pour chacune des autres, appeler `changerStatut(boutique_id, id, 'annulee', { par: 'systeme', attendu: 'nouvelle' })` ;
  4. une erreur `STATUT_CONFLIT` ou `COMMANDE_INTROUVABLE` compte comme ignorée ; toute autre erreur est journalisée (`console.error`) et n'arrête pas les commandes suivantes.

  Idempotente : un second appel immédiat renvoie `{ expirees: 0 }`.
- Produces: `demarrerTaches({ intervalleMs = 3_600_000 } = {}): () => void` dans `planificateur.js`. Il lance `expirerCommandes()` une première fois puis toutes les `intervalleMs` (`setInterval(...).unref()`). Un passage n'est jamais lancé tant que le précédent n'est pas fini (drapeau `enCours`). Les erreurs sont journalisées et jamais levées. La fonction renvoie de quoi arrêter l'intervalle. `server.js` l'appelle si `config.tachesActives`. Le plan 4 y ajoutera le recalcul des statuts d'abonnement.

- [ ] **Step 1: Tests qui échouent** dans `tests/jobs/expirationCommandes.test.js`.
  - Commande `nouvelle` de 73 h → `annulee`, stock remis, historique `par === 'systeme'`.
  - Commande `nouvelle` de 71 h → inchangée.
  - Commande `confirmee` de 100 h → inchangée.
  - Boutique suspendue (essai expiré, sans abonnement) avec une commande `nouvelle` de 100 h → inchangée.
  - Boutique `bloquee_par_admin` → inchangée.
  - Second appel → `{ expirees: 0 }`.
  - `Promise.all([expirerCommandes(), PATCH marchand annulee])` sur la même commande → stock remis une seule fois et une seule ligne `annulee` dans l'historique.
  - `tests/jobs/planificateur.test.js`, avec `jest.useFakeTimers()` et un mock d'`expirerCommandes` :
    - un appel immédiat, puis un à chaque intervalle ;
    - pas de second appel si le premier n'est pas résolu ;
    - un rejet ne fait pas planter le planificateur.
- [ ] **Step 2: Lancer** `npx jest tests/jobs -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npx jest tests/jobs -i`, puis `node -e "require('./src/jobs/planificateur')"` pour vérifier le chargement. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(jobs): expiration automatique des commandes nouvelles après 72 h`.

### Task 8: Clients, avis et statistiques

**Files:**
- Create: `src/modules/clients/{client.routes,client.controller,client.service,client.validation}.js`, `src/modules/avis/{avis.routes,avis.controller,avis.service,avis.validation}.js`, `src/modules/stats/{stats.routes,stats.controller,stats.service,stats.validation}.js`, `tests/modules/marchand.{clients,avis,stats}.test.js`
- Modify: `src/modules/marchand/marchand.routes.js`

**Interfaces:**
- Produces: les routes clients.
  - `GET /api/marchand/clients?q&page&par_page` renvoie `{ clients: [{ id, nom, telephone, email, adresse, nb_commandes, total_achats }], total, page, par_page }`. `q` cherche dans le nom et le téléphone, sans tenir compte de la casse. Tri par `total_achats` décroissant, puis par `nom`.
  - `GET /api/marchand/clients/:id` renvoie `{ client, commandes }`, avec les 20 dernières commandes au format de la liste de la Task 6. Un client inconnu ou d'une autre boutique répond `404 CLIENT_INTROUVABLE`.
- Produces: les routes avis.
  - `GET /api/marchand/avis?produit_id&masque=true|false&page&par_page` renvoie `{ avis: [{ id, produit: { id, nom }, nom_client (nom complet), note, commentaire, masque, cree_le }], total, … }`.
  - `PATCH /api/marchand/avis/:id` reçoit `{ masque: boolean }` et renvoie `{ avis, note_moyenne }`. Dans la même transaction :
    1. `SELECT id FROM produits WHERE id = $p AND boutique_id = $b FOR UPDATE` ;
    2. mise à jour de l'avis ;
    3. recalcul de `note_moyenne` comme moyenne des avis non masqués, 0 s'il n'y en a aucun.
  - Un avis inconnu ou d'une autre boutique répond `404 AVIS_INTROUVABLE`.
- Produces: `GET /api/marchand/stats?mois=1–24 (défaut 12)`, qui renvoie :
  ```
  {
    resume: { chiffre_affaires, commandes_par_statut: { nouvelle, confirmee, payee, livree, annulee }, nb_clients, nb_produits },
    evolution_mensuelle: [{ mois: 'AAAA-MM', chiffre_affaires, nb_commandes }],
    ca_par_categorie: [{ categorie, chiffre_affaires }],
    ca_par_ville: [{ ville, chiffre_affaires }],
    top_produits: [{ nom, quantite, chiffre_affaires }],
    stock_critique: [{ id, nom, stock }]
  }
  ```
  - **Chiffre d'affaires** : somme des commandes `payee` et `livree`. `evolution_mensuelle` ne compte que ces commandes.
  - **Mois** : calculés en UTC, et heure de Conakry, puisque la Guinée est à UTC+0. La liste couvre les `mois` derniers mois, mois en cours compris, et les mois vides valent 0.
  - **`ca_par_categorie`** : obtenu via `commande_articles` puis `produits` puis `categories`. Les libellés de repli sont `'Sans catégorie'` (catégorie ou produit absent) et `'Produit supprimé'` (`produit_id` null).
  - **`ca_par_ville`** : regroupé sur `client_ville`, avec `'Non précisée'` quand la ville est vide.
  - **`top_produits`** : 5 produits, regroupés par le `nom` de la ligne de commande, triés par quantité.
  - **`stock_critique`** : produits actifs dont le stock est inférieur à 5, triés par stock croissant, 20 au maximum.
  - Montants : `BigInt`, sérialisés par le replacer.
  - Agrégations faites avec `tx.$queryRaw` paramétré **sous `withBoutique`**, en filtrant aussi explicitement sur `boutique_id = ${b}::uuid`.

- [ ] **Step 1: Tests qui échouent.**
  - Clients :
    - recherche `q='621'` ;
    - le client de B n'apparaît pas et `GET /clients/<id de B>` → 404.
  - Avis :
    - masquer l'un de deux avis notés 5 et 1 → `note_moyenne === 5` ;
    - le démasquer → 3 ;
    - masquer le seul avis → 0 ;
    - le `GET` vitrine `/api/vitrine/:slug/produits/:slug/avis` ne renvoie plus l'avis masqué ;
    - avis de B → 404.
  - Stats, avec des commandes A créées par la fabrique : `payee` 20 000, `livree` 30 000, `annulee` 50 000, `nouvelle` 10 000, plus une commande `livree` de 99 000 chez B :
    - `resume.chiffre_affaires === 50000` ;
    - `commandes_par_statut.annulee === 1` ;
    - `evolution_mensuelle` a 12 entrées et la dernière vaut 50 000 ;
    - aucune valeur ne contient les 99 000 de B ;
    - `stock_critique` contient un produit de stock 2 mais pas un produit inactif de stock 0 ;
    - `mois=25` → 400.
- [ ] **Step 2: Lancer** `npx jest tests/modules/marchand.clients.test.js tests/modules/marchand.avis.test.js tests/modules/marchand.stats.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests, puis la suite complète `npm test` (Docker et la base de test démarrés : `npm run db:test:up`). Attendu : PASS, aucune régression.
- [ ] **Step 5: Commit** `feat(marchand): clients, modération des avis et statistiques`.

---

## Fin du plan 3 — résultat attendu

- `/api/marchand/*` est complet et protégé. Une boutique suspendue ou bloquée reçoit 403 partout, et chaque route a son test d'isolation entre A et B.
- Le profil et le mot de passe du marchand sont modifiables.
- Les commandes `nouvelle` sont annulées automatiquement après 72 h, avec le stock remis.
- `npm test` passe en entier.

## Notes pour les plans suivants

- Plan 4 (abonnements) :
  - monter `/api/marchand/abonnement` **avant** `gardeAbonnement`, car il doit rester accessible quand la boutique est suspendue ;
  - ajouter le recalcul horaire des statuts dans `demarrerTaches` ;
  - au retour d'une boutique suspendue, ses commandes `nouvelle` de plus de 72 h seront annulées au passage suivant : prévenir le commerçant dans l'email de réactivation, ou décaler l'expiration.
- Plan 6 (notifications) : brancher `commande.statut_change` à l'endroit marqué dans `changerStatut`. L'expiration (`par = 'systeme'`) doit aussi prévenir le client.
- Plan 7 (frontend) :
  - le marchand voit le nom complet du client dans les avis ;
  - afficher `visible_en_vitrine` sur la liste des produits ;
  - au changement de slug, avertir que l'ancien lien cesse de fonctionner et peut être repris par une autre boutique.
- Sécurité, à traiter avec le plan 6 (mot de passe oublié) : un changement de mot de passe n'invalide pas les jetons JWT déjà émis (7 jours). Ajouter un `mot_de_passe_modifie_le` vérifié par `protect`.

### Ajouts après la relecture finale du plan 3

- Plan 4 :
  - ajouter un verrou consultatif PostgreSQL aux tâches planifiées (spec §7.7) ;
  - arrêter proprement le planificateur à l'arrêt du serveur (la fonction d'arrêt renvoyée par `demarrerTaches` n'est pas encore utilisée dans `server.js`).
- Plan 7 :
  - **Format des URL d'images.** Seules les URL renvoyées par `POST /api/marchand/images` sont acceptées : chemin exact, sans transformation, sans query ni fragment.
  - **Statistiques.** `?mois` ne limite que `evolution_mensuelle` ; les autres agrégats couvrent toute la période. Les villes sont affichées en `initcap`.
  - **Annulations concurrentes.** Sur un 409 (`STATUT_CONFLIT` ou `TRANSITION_INVALIDE`), recharger la commande.
- Petits points différés :
  - **Recherche.** Le type MIME envoyé par le client n'est pas vérifié (un GIF renommé fera échouer l'enregistrement du produit en 400). `CMD-n` dans la recherche clients cherche dans le nom. `+224` seul ne trouve rien. `%` et `_` ne sont pas échappés dans les recherches.
  - **Concurrence.** Une lecture de PATCH produit n'est pas verrouillée.
  - **Tests.** Pas de test unitaire des cas limites de `slugLocalLibre`.
- Tests : la base PostgreSQL de test tourne en mémoire sans fsync (`docker-compose.test.yml`), ce qui fait passer la suite complète d'environ 10 min à environ 80 s. Elle est vidée à chaque redémarrage du conteneur, et le `globalSetup` réapplique les migrations.
