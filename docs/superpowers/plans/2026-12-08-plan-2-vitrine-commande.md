# Plan 2 — Vitrine publique, commande sans compte et suivi (backend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exposer l'API publique `/api/vitrine/:slug` d'une boutique : informations, catalogue (catégories, produits, fiche, avis), création de commande sans compte avec stock atomique, suivi par jeton et dépôt d'avis après livraison — toutes les données boutique lues et écrites sous RLS via `withBoutique`.

**Architecture:** Nouveau module `src/modules/vitrine/` (routes, contrôleur mince, services testables). Chaîne de middlewares par route : `resolveBoutiqueFromSlug` (plan 1) → `gardeVitrine` (calcule le statut à la volée, place `req.boutiqueDisponible`) → `exigerBoutiqueDisponible` sur les routes de catalogue et d'écriture. Le module vitrine n'importe jamais `prismaAdmin` : tout passe par `withBoutique(req.boutique.id, tx => …)`.

**Tech Stack:** Express 4, Prisma 6 (JS), PostgreSQL 16 (RLS), zod 3, express-rate-limit 7, Jest 30 + Supertest 7 (identique au plan 1).

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md` (sections 6.3, 6.4, 6.5 — lignes vitrine et suivi, 7.1, 7.2, 7.3, 7.5, 7.9).

**Base de code :** livrée par le plan 1 (branche `refonte/multi-boutiques`). À lire avant de coder : `src/app.js`, `src/core/errors.js`, `src/core/db/tenant.js` (règles d'usage dans l'en-tête), `src/middlewares/{resolveBoutique,gardeAbonnement,validate,rateLimit,errorHandler}.js`, `src/modules/boutiques/statut.js`, `src/modules/reglages/reglages.service.js`, `prisma/schema.prisma`, `tests/helpers/{db,factories}.js`, et la section « Notes héritées » à la fin de `docs/superpowers/plans/2026-12-07-plan-1-socle-backend.md`.

## Global Constraints

- Toutes les contraintes globales du plan 1 restent en vigueur (messages d'API en français, GNF en `BigInt`, UUID, format d'erreur `{ status, code, message }`, aucun `boutique_id` lu depuis le corps ou la query, allowlist `prismaAdmin`, commandes `npm` dans `conakrymarket-backend/`).
- Le module `src/modules/vitrine/**` et `src/middlewares/gardeVitrine.js` **n'importent pas** `prismaAdmin` ; l'allowlist de `tests/db/imports.test.js` ne change pas.
- Les identifiants venant de l'URL ou du corps sont toujours combinés avec `boutique_id: req.boutique.id` dans les requêtes.
- Statuts de commande : `nouvelle | confirmee | payee | livree | annulee`. Modes de paiement : `especes_livraison | orange_money | mtn_momo`.
- Référence de commande affichée : `CMD-` + numéro sur 4 chiffres minimum (`CMD-0042`, `CMD-12345`).
- Jeton de suivi : 24 octets aléatoires (`crypto.randomBytes(24)`) encodés en base64url (32 caractères, 192 bits).
- Téléphone client : format guinéen, normalisé en `+224` suivi de 9 chiffres commençant par `6`.
- Pagination produits : `par_page` par défaut 24, maximum 48 ; `page` ≥ 1.
- Jamais `prisma migrate reset` ni variable de consentement IA de Prisma ; la base de test est remise à zéro par `resetDb()`.
- Une boutique sans aucun moyen de paiement actif accepte uniquement `especes_livraison`.

## Review Focus

1. **Deux clients achètent la dernière unité en même temps** : une commande réussit (201), l'autre reçoit 409 `STOCK_INSUFFISANT`, le stock finit à 0 et jamais à -1. → test dans Task 4.
2. **Le même produit apparaît deux fois dans le panier** : les quantités sont additionnées et le stock est vérifié sur le total, pas ligne par ligne. → test dans Task 4.
3. **Le même client tape son numéro de quatre façons** (`+224 621 23 45 67`, `00224621234567`, `621234567`, `621-23-45-67`) : une seule fiche client, avec `nb_commandes` = 4 ; `12345` → 400 `VALIDATION`. → tests dans Task 1 et Task 4.
4. **L'essai expire pendant que le client remplit son panier** (statut stocké `essai`, mais `date_fin_essai` passée) : la commande est refusée en 403 `BOUTIQUE_INDISPONIBLE`, et le suivi d'une commande existante reste consultable. → tests dans Task 2 et Task 5.
5. **Un panier contient un produit inactif, masqué par la limite de formule, ou appartenant à une autre boutique** : 400 `PRODUIT_INDISPONIBLE`, aucun stock décrémenté, aucun numéro consommé. → tests dans Task 3 et Task 4.

---

### Task 1: Socle commun (détails d'erreur, téléphone, référence, date des avis, limiteur, fabriques)

**Files:**
- Modify: `src/core/errors.js`, `src/middlewares/errorHandler.js`, `src/core/config.js`, `src/middlewares/rateLimit.js`, `.env.example`, `prisma/schema.prisma`, `tests/helpers/factories.js`
- Create: `prisma/migrations/<ts>_avis_date/migration.sql` (généré par `prisma migrate diff`, voir étape 5), `src/core/telephone.js`, `src/modules/commandes/reference.js`, `tests/core/telephone.test.js`, `tests/modules/reference.test.js`
- Test: `tests/app.test.js` (ajout), `tests/db/schema.test.js` (ajout)

**Interfaces:**
- Consumes: `AppError`, `errorHandler`, `config`, `creerLimiteur` interne de `rateLimit.js` (plan 1).
- Produces: `new AppError(message, statusCode, code, details?)` — `details` (objet ou tableau) est renvoyé tel quel dans la réponse JSON sous la clé `details` quand il est défini.
- Produces: `normaliserTelephone(brut: string): string | null` dans `src/core/telephone.js` — retire espaces, points, tirets et parenthèses, accepte les préfixes `+224` et `00224`, exige 9 chiffres commençant par `6`, renvoie `'+224' + 9 chiffres` ou `null`.
- Produces: `formaterReference(numero: number): string` dans `src/modules/commandes/reference.js` → `'CMD-' + String(numero).padStart(4, '0')`.
- Produces: `config.rateLimit.commandeMax` (env `RATE_LIMIT_COMMANDE_MAX`, défaut 10) et `config.rateLimit.commandeWindowMs` (env `RATE_LIMIT_COMMANDE_WINDOW_MS`, défaut 900000) ; `creerLimiteurCommande()` exporté par `rateLimit.js`.
- Produces: colonne `avis.cree_le` (`DateTime @default(now()) @db.Timestamptz(6)`).
- Produces: fabriques `creerCategorie(boutiqueId, overrides?) → Categorie`, `creerMoyenPaiement(boutiqueId, overrides?) → MoyenPaiement` (défaut `{ type: 'orange_money', numero: '+224620000000', actif: true }`), et `creerProduit` accepte `categorie_id` dans `overrides`.

- [ ] **Step 1: Écrire les tests qui échouent**

`tests/core/telephone.test.js` :
```js
const { normaliserTelephone } = require('../../src/core/telephone');
test.each(['+224 621 23 45 67', '00224621234567', '621234567', '621-23-45-67', '(621) 23.45.67'])(
  'normalise %s', (brut) => expect(normaliserTelephone(brut)).toBe('+224621234567'));
test.each(['12345', '721234567', '+33612345678', '6212345678', '', 'abc'])(
  'refuse %s', (brut) => expect(normaliserTelephone(brut)).toBeNull());
```
`tests/modules/reference.test.js` : `formaterReference(42)` → `'CMD-0042'`, `formaterReference(12345)` → `'CMD-12345'`, `formaterReference(1)` → `'CMD-0001'`.
`tests/app.test.js` (ajout) : une route de test qui lève `new AppError('Stock insuffisant.', 409, 'STOCK_INSUFFISANT', [{ produit_id: 'x', stock_disponible: 0 }])` répond 409 avec `body.details` égal au tableau ; une `AppError` sans `details` n'a pas de clé `details` dans la réponse.
`tests/db/schema.test.js` (ajout) : `prismaAdmin.avis.create` sans `cree_le` produit un `cree_le` non nul (via des données créées avec les fabriques).

- [ ] **Step 2: Lancer les tests et vérifier qu'ils échouent**

Run: `npx jest tests/core/telephone.test.js tests/modules/reference.test.js tests/app.test.js tests/db/schema.test.js -i`
Expected: FAIL (modules introuvables, `details` absent, colonne `cree_le` absente).

- [ ] **Step 3: Implémenter**

- `AppError` : 4e paramètre facultatif `details`, stocké tel quel ; `errorHandler` l'ajoute à la réponse seulement s'il est défini.
- `telephone.js`, `reference.js` selon les interfaces.
- `config.js` + `rateLimit.js` + `.env.example` : valeurs du limiteur de commande ; réponse 429 identique aux autres limiteurs.
- `schema.prisma` : `cree_le` sur `Avis`. Écrire la migration à la main (`migrate dev` exige un terminal interactif) : dossier `prisma/migrations/<AAAAMMJJHHMMSS>_avis_date/migration.sql` contenant `ALTER TABLE "avis" ADD COLUMN "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;`, fins de ligne LF. Appliquer avec `npx dotenv -e .env.test -- prisma migrate deploy`, puis vérifier l'absence de dérive : `npx dotenv -e .env.test -- prisma migrate diff --from-url "<DATABASE_URL de .env.test>" --to-schema-datamodel prisma/schema.prisma --exit-code` doit sortir avec le code 0.
- Fabriques : `creerCategorie` (nom et slug uniques), `creerMoyenPaiement`.

- [ ] **Step 4: Lancer les tests et vérifier qu'ils passent**

Run: `npx jest tests/core tests/modules/reference.test.js tests/app.test.js tests/db -i` puis `npm test`.
Expected: PASS, sortie sans avertissement.

- [ ] **Step 5: Commit**

```bash
git add -A conakrymarket-backend
git commit -m "feat(core): détails d'erreur, téléphone guinéen, référence de commande, date des avis, limiteur de commande"
```

---

### Task 2: Garde vitrine et informations publiques de la boutique

**Files:**
- Create: `src/middlewares/gardeVitrine.js`, `src/modules/vitrine/vitrine.routes.js`, `src/modules/vitrine/vitrine.controller.js`, `src/modules/vitrine/boutique.service.js`, `tests/modules/vitrine.boutique.test.js`
- Modify: `src/app.js` (monter `/api/vitrine`)

**Interfaces:**
- Consumes: `resolveBoutiqueFromSlug`, `calculerStatut`, `estDisponible`, `JOUR_MS` (plan 1), `lireReglage('seuil_alerte_jours')`, `withBoutique`, `AppError`.
- Produces: `gardeVitrine(req, res, next)` — recalcule le statut avec `calculerStatut(req.boutique, new Date(), Number(seuil ?? 7))` **sans l'écrire en base**, remplace `req.boutique.statut` par la valeur calculée et place `req.boutiqueDisponible = estDisponible(req.boutique)`.
- Produces: `exigerBoutiqueDisponible(req, res, next)` — 403 `BOUTIQUE_INDISPONIBLE`, message « Cette boutique est temporairement indisponible. », si `!req.boutiqueDisponible`.
- Produces: `creerRoutesVitrine(): express.Router` monté par `createApp` sur `/api/vitrine` ; toutes les routes du module commencent par `/:slug` et enchaînent `resolveBoutiqueFromSlug, gardeVitrine`.
- Produces: `GET /api/vitrine/:slug` → `200 { boutique, disponible, afficher_mention, moyens_paiement }` :
  - `boutique` : `{ slug, nom, logo_url, banniere_url, couleur_principale, description, telephone, whatsapp, adresse, ville }` — jamais `statut`, `bloquee_par_admin`, dates, `formule_id`, `proprietaire_id`.
  - `disponible` : booléen ; quand `false`, `moyens_paiement` vaut `[]`.
  - `afficher_mention` : `true` sauf si la formule de la boutique a `retirer_mention = true`.
  - `moyens_paiement` : moyens actifs `[{ type, numero }]` triés par type ; si aucun n'est actif : `[{ type: 'especes_livraison', numero: null }]`.
  - Réponse calculée dans `withBoutique(req.boutique.id, tx => …)` (`tx.formule`, `tx.moyenPaiement`).

- [ ] **Step 1: Écrire les tests qui échouent** (`tests/modules/vitrine.boutique.test.js`, `resetDb()` en `beforeEach`)

- `GET /api/vitrine/<slug>` d'une boutique en essai → 200, `disponible: true`, `boutique.nom` correct, `afficher_mention: true`, aucune des clés `statut`, `bloquee_par_admin`, `proprietaire_id`, `formule_id`, `date_fin_essai` dans `body.boutique`.
- Boutique avec deux moyens actifs (`orange_money`, `especes_livraison`) et un inactif (`mtn_momo`) → `moyens_paiement` contient exactement les deux actifs.
- Boutique sans moyen de paiement → `moyens_paiement` égal à `[{ type: 'especes_livraison', numero: null }]`.
- Boutique sur une formule `retirer_mention: true` → `afficher_mention: false`.
- **Review Focus 4** : boutique avec `statut: 'essai'` stocké mais `date_fin_essai` = hier → 200, `disponible: false`, `moyens_paiement: []` ; le statut stocké en base n'a pas changé (la vitrine n'écrit pas).
- Boutique `bloquee_par_admin: true` → `disponible: false`.
- Slug inconnu → 404 `BOUTIQUE_INTROUVABLE` ; slug `%00` → 404.
- `exigerBoutiqueDisponible` : une route de test montée via `extraRoutes` avec `resolveBoutiqueFromSlug, gardeVitrine, exigerBoutiqueDisponible` → 403 `BOUTIQUE_INDISPONIBLE` pour une boutique suspendue, 200 pour une boutique active.

- [ ] **Step 2: Lancer et vérifier l'échec**

Run: `npx jest tests/modules/vitrine.boutique.test.js -i`
Expected: FAIL (module introuvable).

- [ ] **Step 3: Implémenter** selon les interfaces. Le contrôleur ne fait que lire `req.boutique`, appeler `boutique.service.js` et répondre.

- [ ] **Step 4: Lancer et vérifier le succès**

Run: `npx jest tests/modules/vitrine.boutique.test.js tests/db/imports.test.js -i` puis `npm test`.
Expected: PASS ; le test d'imports confirme que `vitrine/` et `gardeVitrine.js` n'importent pas `prismaAdmin`.

- [ ] **Step 5: Commit**

```bash
git add -A conakrymarket-backend
git commit -m "feat(vitrine): garde de disponibilité et informations publiques de la boutique"
```

---

### Task 3: Catalogue — catégories, produits, fiche produit, avis publiés

**Files:**
- Create: `src/modules/vitrine/catalogue.service.js`, `src/modules/vitrine/vitrine.validation.js`, `tests/modules/vitrine.catalogue.test.js`
- Modify: `src/modules/vitrine/vitrine.routes.js`, `src/modules/vitrine/vitrine.controller.js`

**Interfaces:**
- Consumes: `withBoutique`, `validate`, `gardeVitrine`, `exigerBoutiqueDisponible` (Task 2).
- Produces: `produitsVisiblesWhere(tx, boutique): Promise<object>` dans `catalogue.service.js` — clause Prisma `where` des produits visibles en vitrine : `{ boutique_id, actif: true }`, plus, si la formule de la boutique a un `max_produits` non nul, `id: { in: <ids des max_produits produits actifs les plus anciens, tri cree_le asc puis id asc> }` (spec §6.5 : les produits au-delà de la limite restent mais sont masqués, les plus anciens restent visibles). Réutilisée par Task 4.
- Produces (toutes derrière `exigerBoutiqueDisponible`) :
  - `GET /api/vitrine/:slug/categories` → `200 { categories: [{ id, nom, slug, image_url, nb_produits }] }`, tri `ordre` asc puis `nom` asc ; `nb_produits` compte les produits **visibles**.
  - `GET /api/vitrine/:slug/produits` — query `.strict()` : `categorie` (slug), `q` (1–100 car., recherche insensible à la casse dans le nom), `prix_min`, `prix_max` (entiers ≥ 0), `mis_en_avant` (`'true'|'false'`), `tri` (`recent` par défaut, `prix_asc`, `prix_desc`), `page`, `par_page` → `200 { produits: [carte], total, page, par_page }` où `carte = { id, nom, slug, prix, prix_barre, image, note_moyenne, en_stock }` (`image` = première image ou `null`, `en_stock` = `stock > 0`). Catégorie inconnue → liste vide (pas 404).
  - `GET /api/vitrine/:slug/produits/:produitSlug` → `200 { produit }` avec `{ id, nom, slug, prix, prix_barre, images, description, caracteristiques, stock, en_stock, note_moyenne, nb_avis, categorie: { nom, slug } | null }` ; produit absent, inactif ou masqué par la limite → 404 `PRODUIT_INTROUVABLE`.
  - `GET /api/vitrine/:slug/produits/:produitSlug/avis` — query `page`, `par_page` (défaut 10, max 50) → `200 { avis: [{ nom_client, note, commentaire, cree_le }], total, page, par_page }`, avis non masqués uniquement, tri `cree_le` desc ; même 404 que la fiche.
  - Query invalide → 400 `VALIDATION`.

- [ ] **Step 1: Écrire les tests qui échouent** (`tests/modules/vitrine.catalogue.test.js`)

- Catégories : deux catégories avec `ordre` 2 et 1 → renvoyées dans l'ordre 1, 2 ; `nb_produits` ignore un produit inactif.
- Liste : 3 produits actifs + 1 inactif → `total: 3` ; filtre `categorie=<slug>` ; `q=SAMS` trouve « Samsung A15 » ; `prix_min=5000&prix_max=20000` borne inclusivement ; `tri=prix_asc` et `prix_desc` ordonnent ; `page=2&par_page=2` renvoie le 3e produit ; `par_page=49` → 400 `VALIDATION` ; paramètre inconnu `foo=1` → 400 `VALIDATION`.
- Les montants sont des nombres JSON (`typeof body.produits[0].prix === 'number'`).
- **Review Focus 5 (limite de formule)** : formule `max_produits: 2`, 3 produits actifs créés à des dates croissantes → la liste contient les 2 plus anciens ; la fiche du 3e → 404 `PRODUIT_INTROUVABLE`.
- Fiche : `caracteristiques`, `images`, `categorie.slug`, `nb_avis` (avis masqués exclus).
- Avis : 2 avis visibles + 1 masqué → `total: 2`, plus récent en premier.
- **Isolation (spec §7.9)** : produit de la boutique B demandé via le slug de A (`/api/vitrine/<slugA>/produits/<slugProduitB>`) → 404 ; liste et catégories de A ne contiennent aucune donnée de B, même avec des slugs de produits identiques dans les deux boutiques.
- Boutique suspendue → 403 `BOUTIQUE_INDISPONIBLE` sur chacune des quatre routes.

- [ ] **Step 2: Lancer et vérifier l'échec**

Run: `npx jest tests/modules/vitrine.catalogue.test.js -i`
Expected: FAIL (routes absentes → 404 `ROUTE_INTROUVABLE`).

- [ ] **Step 3: Implémenter** — services dans `withBoutique`, `findMany` + `count` dans la même transaction, montants restant des `BigInt` (le replacer JSON les convertit).

- [ ] **Step 4: Lancer et vérifier le succès**

Run: `npx jest tests/modules/vitrine.catalogue.test.js -i` puis `npm test`.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A conakrymarket-backend
git commit -m "feat(vitrine): catalogue public (catégories, produits, fiche, avis) avec limite de formule"
```

---

### Task 4: Création de commande sans compte

**Files:**
- Create: `src/modules/vitrine/commande.service.js`, `tests/modules/vitrine.commande.test.js`
- Modify: `src/modules/vitrine/vitrine.routes.js`, `src/modules/vitrine/vitrine.controller.js`, `src/modules/vitrine/vitrine.validation.js`

**Interfaces:**
- Consumes: `withBoutique`, `produitsVisiblesWhere` (Task 3), `normaliserTelephone`, `formaterReference`, `creerLimiteurCommande`, `AppError(…, details)` (Task 1), `exigerBoutiqueDisponible` (Task 2).
- Produces: `POST /api/vitrine/:slug/commandes` (limiteur de commande, puis `exigerBoutiqueDisponible`) avec le corps `.strict()` :
  `{ client: { nom (2–100), telephone, email? (email valide), ville? (≤ 100), quartier? (≤ 100), details? (≤ 500) }, mode_paiement, articles: [{ produit_id (uuid), quantite (entier 1–100) }] (1–50 lignes) }`
  → `201 { commande: { numero, reference, jeton_suivi, statut: 'nouvelle', montant_total, mode_paiement, cree_le }, instructions_paiement: { type, numero, montant_total, reference }, lien_suivi: '/b/<slug>/suivi/<jeton>' }`.
- Produces: `creerCommande(boutique, donnees): Promise<{ commande, instructions_paiement, lien_suivi }>` dans `commande.service.js`, entièrement dans **un** `withBoutique(boutique.id, tx => …)` :
  1. Téléphone : `normaliserTelephone` ; `null` → 400 `VALIDATION` (`erreurs: [{ champ: 'body.client.telephone', message: 'Numéro de téléphone guinéen invalide.' }]`) — à faire dans le schéma zod (`transform` + `refine`) pour garder le format d'erreur de `validate`.
  2. Lignes fusionnées par `produit_id` (quantités additionnées), puis triées par `produit_id` (ordre de verrouillage constant).
  3. Mode de paiement : doit être un moyen actif de la boutique, ou `especes_livraison` si la boutique n'en a aucun ; sinon 400 `MODE_PAIEMENT_INDISPONIBLE`.
  4. Produits : chargés avec `produitsVisiblesWhere` + `id: { in: ids }` ; tout id absent → 400 `PRODUIT_INDISPONIBLE`, `details: [{ produit_id }]`.
  5. Stock : pour chaque ligne, `` tx.$executeRaw`UPDATE produits SET stock = stock - ${q} WHERE id = ${id}::uuid AND boutique_id = ${b}::uuid AND stock >= ${q}` `` ; si un résultat vaut 0 → lever 409 `STOCK_INSUFFISANT`, `details: [{ produit_id, nom, stock_disponible }]` (relu dans la transaction) — la levée annule toute la transaction.
  6. Numéro : `` tx.$queryRaw`UPDATE boutiques SET prochain_numero_commande = prochain_numero_commande + 1 WHERE id = ${b}::uuid RETURNING prochain_numero_commande - 1 AS numero` ``.
  7. Prix recalculés depuis la base (`prix` courant) ; `sous_total = prix * quantite` ; `montant_total` = somme ; tout en `BigInt`.
  8. Fiche client : `upsert` sur `(boutique_id, telephone)` — création avec `nom, telephone, email, adresse` (adresse = `quartier, ville`), mise à jour de `nom`, de `email` s'il est fourni, `nb_commandes: { increment: 1 }`, `total_achats: { increment: montant_total }`.
  9. Commande (`jeton_suivi` = base64url de 24 octets, snapshot client, `client_id`), articles (`nom`, `prix_unitaire`, `quantite`, `sous_total`), historique `{ statut: 'nouvelle', par: 'client' }`.
  10. `instructions_paiement.numero` = numéro du moyen de paiement choisi (`null` pour `especes_livraison`).
- Les messages d'erreur : `PRODUIT_INDISPONIBLE` « Un ou plusieurs produits ne sont plus disponibles. », `STOCK_INSUFFISANT` « Stock insuffisant pour un ou plusieurs produits. », `MODE_PAIEMENT_INDISPONIBLE` « Ce mode de paiement n'est pas proposé par la boutique. ».

- [ ] **Step 1: Écrire les tests qui échouent** (`tests/modules/vitrine.commande.test.js`)

- Commande nominale (2 produits, `orange_money` actif) → 201 ; `reference` = `CMD-0001` ; `montant_total` = somme des prix en base (même si le corps tentait d'envoyer un prix : champ inconnu → 400 `VALIDATION`) ; stocks décrémentés ; une ligne d'historique `nouvelle` / `client` ; `jeton_suivi` correspond à `/^[A-Za-z0-9_-]{32}$/` ; `lien_suivi` = `/b/<slug>/suivi/<jeton>` ; `instructions_paiement.numero` = numéro Orange Money de la boutique.
- Deuxième commande → `CMD-0002` ; une commande d'une autre boutique ne change pas ce compteur.
- **Review Focus 2** : `articles: [{ produit_id: P, quantite: 2 }, { produit_id: P, quantite: 2 }]` avec stock 3 → 409 `STOCK_INSUFFISANT` ; avec stock 4 → 201, une seule ligne d'article de quantité 4, stock 0.
- **Review Focus 1** : produit de stock 1, deux `POST` lancés avec `Promise.all` → statuts triés `[201, 409]`, stock final 0, une seule commande en base.
- **Rollback** : panier [A (stock 5, qté 1), B (stock 0, qté 1)] → 409 avec `details[0].produit_id = B` ; stock de A toujours 5, `prochain_numero_commande` inchangé, 0 commande, 0 fiche client.
- **Review Focus 5** : produit inactif → 400 `PRODUIT_INDISPONIBLE` ; produit de la boutique B dans le panier de A → 400 `PRODUIT_INDISPONIBLE`, stock de B inchangé ; produit masqué par `max_produits` → 400.
- **Review Focus 3** : quatre commandes avec `+224 621 23 45 67`, `00224621234567`, `621234567`, `621-23-45-67` → une seule fiche `clients_boutique` (`telephone: '+224621234567'`, `nb_commandes: 4`, `total_achats` = somme) ; `12345` → 400 `VALIDATION` avec `champ: 'body.client.telephone'`.
- Mode `mtn_momo` non proposé → 400 `MODE_PAIEMENT_INDISPONIBLE` ; boutique sans moyen : `especes_livraison` → 201, `orange_money` → 400.
- `articles: []` → 400 ; `quantite: 0` → 400 ; 51 lignes → 400 ; `client.email: 'pas-un-email'` → 400.
- **Review Focus 4** : boutique `essai` dont `date_fin_essai` est passée → 403 `BOUTIQUE_INDISPONIBLE`, aucun stock touché.
- Limiteur : 11 commandes valides successives sur la même app → la 11e reçoit 429 `TROP_DE_REQUETES` (défaut 10 ; ne pas fixer `RATE_LIMIT_COMMANDE_MAX` dans `.env.test`). Les limiteurs étant propres à chaque app, **créer l'app dans `beforeEach`** dans tous les fichiers de test de la vitrine pour que les tests restent indépendants.
- Montants JSON : `typeof body.commande.montant_total === 'number'`.

- [ ] **Step 2: Lancer et vérifier l'échec**

Run: `npx jest tests/modules/vitrine.commande.test.js -i`
Expected: FAIL.

- [ ] **Step 3: Implémenter** `creerCommande` et la route selon les interfaces. Pas de `prismaAdmin` ; tout SQL brut paramétré (règle (a) de `tenant.js`).

- [ ] **Step 4: Lancer et vérifier le succès**

Run: `npx jest tests/modules/vitrine.commande.test.js -i` puis `npm test`.
Expected: PASS, y compris le test concurrent sur plusieurs exécutions (`npx jest tests/modules/vitrine.commande.test.js -i -t "dernière unité"` lancé 3 fois).

- [ ] **Step 5: Commit**

```bash
git add -A conakrymarket-backend
git commit -m "feat(vitrine): création de commande sans compte (prix recalculés, stock atomique, fiche client)"
```

---

### Task 5: Suivi de commande par jeton et dépôt d'avis

**Files:**
- Create: `src/modules/vitrine/suivi.service.js`, `tests/modules/vitrine.suivi.test.js`
- Modify: `src/modules/vitrine/vitrine.routes.js`, `src/modules/vitrine/vitrine.controller.js`, `src/modules/vitrine/vitrine.validation.js`

**Interfaces:**
- Consumes: `withBoutique`, `formaterReference`, `creerLimiteurCommande` (réutilisé pour les avis), `gardeVitrine`, `exigerBoutiqueDisponible`.
- Produces: `GET /api/vitrine/:slug/suivi/:jeton` — **sans** `exigerBoutiqueDisponible` (consultable même boutique suspendue ou bloquée, spec §6.5) → `200 { commande, boutique, instructions_paiement, avis_possibles }` :
  - `commande` : `{ reference, statut, montant_total, mode_paiement, cree_le, client: { nom, ville, quartier }, articles: [{ produit_id, nom, prix_unitaire, quantite, sous_total }], historique: [{ statut, date }] }` (historique trié par date asc, sans le champ `par`, sans téléphone ni email du client) ;
  - `boutique` : `{ nom, logo_url, telephone, whatsapp, adresse, ville, disponible }` ;
  - `instructions_paiement` : comme à la création ;
  - `avis_possibles` : `[{ produit_id, nom }]` — articles dont le produit existe encore et sans avis, seulement si `statut === 'livree'` et boutique disponible ; sinon `[]`.
  - Jeton de forme invalide (`!/^[A-Za-z0-9_-]{32}$/`) ou inconnu dans **cette** boutique → 404 `COMMANDE_INTROUVABLE` (« Commande introuvable. »).
- Produces: `POST /api/vitrine/:slug/suivi/:jeton/avis` (limiteur, `exigerBoutiqueDisponible`) corps `.strict()` `{ produit_id (uuid), note (entier 1–5), commentaire? (≤ 1000) }` → `201 { avis: { produit_id, note, commentaire, nom_client, cree_le } }`, dans un seul `withBoutique` :
  - commande introuvable → 404 `COMMANDE_INTROUVABLE` ;
  - statut ≠ `livree` → 403 `AVIS_NON_AUTORISE` (« Vous pourrez donner votre avis une fois la commande livrée. ») ;
  - produit absent des articles de la commande → 400 `PRODUIT_HORS_COMMANDE` ;
  - avis déjà déposé pour `(commande, produit)` → 409 `AVIS_EXISTANT` (attraper le `P2002` de la contrainte unique) ;
  - `nom_client` = `client_nom` de la commande ; puis `produits.note_moyenne` recalculée = moyenne des avis non masqués du produit, dans la même transaction.

- [ ] **Step 1: Écrire les tests qui échouent** (`tests/modules/vitrine.suivi.test.js` ; créer les commandes via `POST /commandes`, puis passer le statut à `livree` via `prismaAdmin`)

- Suivi nominal → 200 ; `reference`, `articles`, `historique[0].statut = 'nouvelle'` ; la réponse ne contient ni `client_telephone`, ni `telephone` client, ni `email`, ni `par`.
- **Review Focus 4** : boutique passée en suspension (dates dans le passé) après la commande → suivi 200 avec `boutique.disponible: false` et `avis_possibles: []` ; dépôt d'avis → 403 `BOUTIQUE_INDISPONIBLE`. Idem pour une boutique `bloquee_par_admin`.
- Jeton `abc` → 404 ; jeton valide d'une commande de B demandé via le slug de A → 404 (**isolation**).
- Commande `nouvelle` → `avis_possibles: []` et dépôt → 403 `AVIS_NON_AUTORISE`.
- Commande `livree` de 2 produits → `avis_possibles` de longueur 2 ; dépôt d'un avis note 4 → 201, `nom_client` = nom du client, `note_moyenne` du produit = 4 ; `avis_possibles` n'en contient plus qu'un ; second dépôt pour le même produit → 409 `AVIS_EXISTANT`.
- `produit_id` d'un produit non commandé (ou d'une autre boutique) → 400 `PRODUIT_HORS_COMMANDE` ; `note: 6` → 400 `VALIDATION`.
- Deux commandes livrées, avis 5 puis 2 sur le même produit → `note_moyenne` 3.5 ; un avis masqué (via `prismaAdmin`) n'entre pas dans la moyenne au dépôt suivant.

- [ ] **Step 2: Lancer et vérifier l'échec**

Run: `npx jest tests/modules/vitrine.suivi.test.js -i`
Expected: FAIL.

- [ ] **Step 3: Implémenter** selon les interfaces.

- [ ] **Step 4: Lancer et vérifier le succès**

Run: `npx jest tests/modules/vitrine.suivi.test.js tests/db/imports.test.js -i` puis `npm test`.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A conakrymarket-backend
git commit -m "feat(vitrine): suivi de commande par jeton et avis après livraison"
```

---

## Fin du plan 2 — résultat attendu

- `/api/vitrine/:slug` expose les informations, le catalogue, la commande, le suivi et les avis d'une boutique, sans compte client.
- Aucune donnée d'une boutique n'est lisible ou modifiable via le slug d'une autre (tests d'isolation dans chaque tâche).
- Toute la suite `npm test` passe.

## Notes pour les plans suivants

- Plan 3 (dashboard marchand) : changement de statut de commande (règles §6.4.5), annulation qui remet le stock (`UPDATE produits SET stock = stock + q`) et ajuste `clients_boutique.nb_commandes`/`total_achats`, masquage d'un avis (recalculer `note_moyenne`), réutiliser `formaterReference` et `produitsVisiblesWhere`.
- Plan 6 (notifications) : brancher `commande.creee` à la fin de `creerCommande` (après validation de la transaction) et `commande.statut_change` au plan 3 ; `app_user` n'a aucun droit sur `notifications`.
- Plan 7 (frontend) : montants JSON en nombres ; afficher `CMD-xxxx` via `reference` ; le panier est par boutique.

### Ajouts après la relecture finale du plan 2

- Plan 3 : l'annulation remet le stock en verrouillant les produits dans l'ordre des `produit_id` (jamais la ligne `boutiques` en premier) ; la suppression d'un produit met `commande_articles.produit_id` à null explicitement (clé NoAction, mapper P2003) ; masquer/démasquer un avis recalcule `note_moyenne` en verrouillant la ligne produit.
- Plan 7 : n'afficher les instructions de paiement que si le statut est `nouvelle` ou `confirmee` ; masquer les champs facultatifs vides ; le 409 `STOCK_INSUFFISANT` ne liste que le premier produit en défaut. Les avis exposent le nom abrégé (« Mariama D. »).
- Plan 8 : ajouter un limiteur de lecture tolérant sur `/api/vitrine` ; vérifier que `req.ip` est la vraie IP client derrière le proxy Render (les limiteurs sont indexés `ip|slug`, IPv6 regroupé par /64 via `ipSure`, à remplacer par `ipKeyGenerator` si express-rate-limit est mis à jour).
- Limites retenues : 50 unités par ligne, 200 par commande ; 30 commandes et 30 avis par IP et par boutique toutes les 15 min (variables `RATE_LIMIT_*`).
