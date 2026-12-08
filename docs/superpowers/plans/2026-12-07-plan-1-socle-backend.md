# Plan 1 — Socle backend multi-boutiques (PostgreSQL + isolation + auth) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer le socle MongoDB du backend par PostgreSQL (Supabase) + Prisma avec isolation des boutiques par Row-Level Security, une application Express durcie, l'inscription marchand + création de boutique, la connexion, et les middlewares de résolution/garde de boutique — le tout couvert par des tests sur un vrai PostgreSQL.

**Architecture:** `src/app.js` exporte `createApp()` (testable avec Supertest) ; `server.js` ne fait que démarrer. Le code est organisé par module (`src/modules/<module>/`). L'accès aux données boutique passe exclusivement par `withBoutique(boutiqueId, fn)` qui place `app.boutique_id` et `SET LOCAL ROLE app_user` dans une transaction, la RLS PostgreSQL filtrant les lignes. Les accès plateforme utilisent `prismaAdmin`, dont l'import est limité par un test.

**Tech Stack:** Node.js (≥ 20), Express 4, Prisma 6 (`prisma`, `@prisma/client` 6.x, JavaScript), PostgreSQL 16 (Docker en local/CI, Supabase en prod), zod 3, bcryptjs, jsonwebtoken, helmet 8, express-rate-limit 7, cors, Jest 30 + Supertest 7.

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md` (sections 6.1, 6.2, 6.5, 7.1, 7.2, 7.4, 7.5, 7.7, 7.9, 7.10).

### Feuille de route des plans (un plan par lot, chacun livrable seul)

1. **Socle backend** (ce plan).
2. Vitrine publique + commande sans compte + suivi (backend).
3. Dashboard marchand : réglages boutique, catégories, produits/images, commandes, clients, avis, stats (backend).
4. Abonnements, formules, coupure, job horaire (backend).
5. Admin plateforme (backend).
6. Notifications email (Brevo, file d'attente, mot de passe oublié).
7. Frontend : layouts, vitrine `/b/:slug`, dashboard, admin, page d'accueil (contenu seulement), Open Graph.
8. Seed de démo complet, déploiement Render + Supabase, suppression de `legacy/`.

Les plans 2 à 8 seront écrits à la fin du plan précédent, à partir du code réellement livré.

## Global Constraints

- Langue des messages d'API : français. Monnaie : GNF, montants en entiers (`BigInt` Prisma / `BIGINT` SQL).
- Clés primaires UUID (`@default(uuid()) @db.Uuid`), dates `@db.Timestamptz(6)`.
- Noms : modèles Prisma en PascalCase français (`Boutique`, `Produit`…), champs et tables en snake_case français (`@@map("boutiques")`), tels que listés au §7.2 de la spec.
- Format d'erreur JSON unique : `{ "status": "fail"|"error", "code": "<CODE>", "message": "<texte FR>" }`.
- Aucun contrôleur n'accepte `boutique_id` depuis le corps ou la query d'une requête.
- `prismaAdmin` n'est importable que depuis : `src/modules/{admin,auth,public,reglages}/**`, `src/jobs/**`, `src/middlewares/{resolveBoutique,gardeAbonnement}.js`, `src/core/db/**`, `prisma/seed.js`, `scripts/**`, `tests/**`.
- Slug boutique : regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, longueur 3–40, mots réservés : `admin, api, app, aide, assets, b, connexion, conakrymarket, dashboard, inscription, static, support, www`.
- Statuts boutique : `essai | active | alerte | suspendue` + drapeau `bloquee_par_admin`. Seuil d'alerte par défaut 7 jours, essai par défaut 14 jours (réglages plateforme `seuil_alerte_jours`, `duree_essai_jours`).
- Toutes les commandes `npm` de ce plan s'exécutent dans `conakrymarket-backend/`.

## Review Focus

1. **Email en casse mixte** (`Awa@Mail.com` puis `awa@mail.com`) : doit être traité comme le même compte (409 à l'inscription, connexion OK). → test dans Task 5.
2. **Deux inscriptions simultanées avec le même slug** : l'une réussit, l'autre reçoit 409 `SLUG_INDISPONIBLE`, jamais 500. → test dans Task 5.
3. **Nom de boutique avec accents/espaces/majuscules sans slug fourni** (`"Épicerie Chez Fanta"`) : slug généré `epicerie-chez-fanta`, et suffixé (`-2`) si déjà pris. → test dans Task 5.
4. **Jeton JWT d'un utilisateur supprimé** : 401 `NON_AUTHENTIFIE`, pas de crash sur `req.user` null. → test dans Task 5.
5. **`withBoutique` appelé avec un identifiant non-UUID ou inexistant** : erreur 400/404 propre ou zéro ligne, jamais de données d'une autre boutique ni 500 non maîtrisé. → test dans Task 3.

---

### Task 1: Outillage, configuration validée et mise à l'écart du code MongoDB

**Files:**
- Create: `docker-compose.test.yml` (racine backend), `.env.example`, `.env.test`, `jest.config.js`, `src/core/config.js`, `tests/core/config.test.js`
- Move: `src/{models,controllers,routes,services,middlewares,config,utils}` → `legacy/src/...` ; `scripts/seed.js`, `scripts/update-images.js` → `legacy/scripts/` (référence pour les plans suivants, non chargés, supprimés au plan 8)
- Modify: `package.json`, `server.js` (temporairement : démarre une app vide, réécrit en Task 4), `.gitignore`
- Modify (racine du dépôt) : `git rm --cached conakrymarket-frontend/.env` et ajouter `.env` au `.gitignore` du frontend s'il n'y est pas ; créer `conakrymarket-frontend/.env.example` avec `VITE_API_URL=http://localhost:5000`

**Interfaces:**
- Produces: `require('src/core/config')` → objet gelé `{ env, port, databaseUrl, jwtSecret, jwtExpiresIn, corsOrigins: string[], rateLimit: { loginMax, loginWindowMs, registerMax, registerWindowMs } }`. Lève `Error('Variable d\'environnement manquante : <NOM>')` au chargement si `DATABASE_URL` ou `JWT_SECRET` manque, ou si `JWT_SECRET` < 32 caractères hors `NODE_ENV=test`.
- Produces: script npm `test` = `jest --runInBand`, `db:test:up` = `docker compose -f docker-compose.test.yml up -d`, `db:test:down`.

- [ ] **Step 1:** Déplacer le code Mongo vers `legacy/` avec `git mv`, retirer `mongoose`, `multer-storage-cloudinary`, `node-cron`, `morgan` des dépendances ; ajouter `@prisma/client@6`, `prisma@6` (dev), `zod@3`, `helmet@8`, `express-rate-limit@7`, `jest@30` (dev), `supertest@7` (dev), `dotenv-cli` (dev). Garder `bcryptjs`, `jsonwebtoken`, `cors`, `express`, `dotenv`, `cloudinary`, `multer`.
- [ ] **Step 2:** Créer `docker-compose.test.yml` : service `postgres:16`, port hôte `54329`, `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=conakry_test`. Créer `.env.test` (commité, aucun secret réel) :
  ```
  NODE_ENV=test
  DATABASE_URL=postgresql://postgres:postgres@localhost:54329/conakry_test
  DIRECT_URL=postgresql://postgres:postgres@localhost:54329/conakry_test
  JWT_SECRET=test-secret
  JWT_EXPIRES_IN=7d
  CORS_ORIGINS=http://localhost:5173
  ```
  `.env.example` : mêmes clés + commentaires (URL pooler Supabase `?pgbouncer=true&connection_limit=1` pour `DATABASE_URL`, connexion directe pour `DIRECT_URL`, `CLOUDINARY_*`).
- [ ] **Step 3: Écrire le test qui échoue** `tests/core/config.test.js` :
  ```js
  test('lève une erreur si JWT_SECRET manque', () => {
    jest.isolateModules(() => {
      const old = process.env.JWT_SECRET; delete process.env.JWT_SECRET;
      expect(() => require('../../src/core/config')).toThrow('Variable d\'environnement manquante : JWT_SECRET');
      process.env.JWT_SECRET = old;
    });
  });
  test('parse CORS_ORIGINS en liste', () => {
    jest.isolateModules(() => {
      process.env.CORS_ORIGINS = 'http://a.com, http://b.com';
      expect(require('../../src/core/config').corsOrigins).toEqual(['http://a.com', 'http://b.com']);
    });
  });
  ```
  `jest.config.js` : `testEnvironment: 'node'`, `setupFiles: ['<rootDir>/tests/setup-env.js']` (charge `.env.test` via `dotenv`), `globalSetup: '<rootDir>/tests/global-setup.js'` (créé en Task 2 ; d'ici là, un fichier qui ne fait rien).
- [ ] **Step 4:** `npm test -- tests/core/config.test.js` → FAIL (module introuvable).
- [ ] **Step 5:** Implémenter `src/core/config.js` (valeurs par défaut : `port` 5000, `jwtExpiresIn` `'7d'`, `loginMax` 10 / `loginWindowMs` 15 min, `registerMax` 5 / `registerWindowMs` 60 min).
- [ ] **Step 6:** `npm test -- tests/core/config.test.js` → PASS.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "chore(backend): outillage tests/Postgres, config validée, code Mongo déplacé dans legacy/"`

---

### Task 2: Schéma Prisma et migrations (tables + RLS)

**Files:**
- Create: `prisma/schema.prisma`, `prisma/migrations/<ts>_init/migration.sql` (généré), `prisma/migrations/<ts>_rls/migration.sql` (écrit à la main), `tests/global-setup.js`, `tests/db/schema.test.js`

**Interfaces:**
- Produces: modèles Prisma `Utilisateur, Boutique, MoyenPaiement, Formule, Abonnement, Categorie, Produit, ClientBoutique, Commande, CommandeArticle, CommandeHistorique, Avis, Notification, ReglagePlateforme` avec exactement les champs du §7.2 de la spec ; tables `utilisateurs, boutiques, moyens_paiement, formules, abonnements, categories, produits, clients_boutique, commandes, commande_articles, commande_historique, avis, notifications, reglages_plateforme`.
- Produces: enums Prisma `Role { marchand admin }`, `StatutBoutique { essai active alerte suspendue }`, `TypePaiement { especes_livraison orange_money mtn_momo }`, `DureeAbonnement { mensuel annuel }`, `StatutAbonnement { en_attente valide refuse }`, `StatutCommande { nouvelle confirmee payee livree annulee }`, `StatutNotification { en_attente envoye echec }`.
- Produces: rôle PostgreSQL `app_user` et politiques RLS (ci-dessous).

- [ ] **Step 1:** Écrire `prisma/schema.prisma` : `datasource db { provider = "postgresql"; url = env("DATABASE_URL"); directUrl = env("DIRECT_URL") }`. Détails non fixés par la spec : `Utilisateur.email` `@unique` (stocké en minuscules par le code), `Boutique.slug` `@unique`, `Boutique.prochain_numero_commande Int @default(1)`, `Boutique.couleur_principale String @default("#F97316")`, `Produit.caracteristiques Json @default("[]")`, `Produit.images String[]`, `ReglagePlateforme { cle String @id; valeur Json }`, `Formule.nom @unique`, `Produit.categorie_id` facultatif (`onDelete: SetNull`), toutes les relations vers `boutiques` en `onDelete: Cascade`. Contrainte `stock >= 0` et `note BETWEEN 1 AND 5` ajoutées en SQL dans la migration RLS. Index composites `@@index([boutique_id, ...])` / `@@unique([boutique_id, slug])` / `@@unique([boutique_id, numero])` / `@@unique([boutique_id, telephone])` / `@@unique([commande_id, produit_id])` selon §7.2.
- [ ] **Step 2:** Démarrer la base de test (`npm run db:test:up`) puis générer la migration init : `npx dotenv -e .env.test -- npx prisma migrate dev --name init` → dossier `prisma/migrations/*_init` créé.
- [ ] **Step 3:** Créer la migration `rls` (`npx dotenv -e .env.test -- npx prisma migrate dev --create-only --name rls`) et y écrire :
  ```sql
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
      CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
    END IF;
  END $$;
  GRANT app_user TO CURRENT_USER;
  GRANT USAGE ON SCHEMA public TO app_user;

  -- Tables tenant : RLS stricte
  -- pour chaque t IN (moyens_paiement, categories, produits, clients_boutique, commandes,
  --                   commande_articles, commande_historique, avis) :
  ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON <t> TO app_user
    USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
    WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
  GRANT SELECT, INSERT, UPDATE, DELETE ON <t> TO app_user;

  -- boutiques : lecture de sa propre ligne, mise à jour de sa propre ligne
  ALTER TABLE boutiques ENABLE ROW LEVEL SECURITY;
  CREATE POLICY boutique_self ON boutiques TO app_user
    USING (id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
    WITH CHECK (id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
  GRANT SELECT, UPDATE ON boutiques TO app_user;
  -- formules, reglages_plateforme : lecture seule
  GRANT SELECT ON formules, reglages_plateforme TO app_user;
  -- utilisateurs, abonnements, notifications : aucun droit pour app_user

  ALTER TABLE produits ADD CONSTRAINT produits_stock_positif CHECK (stock >= 0);
  ALTER TABLE avis ADD CONSTRAINT avis_note_1_5 CHECK (note BETWEEN 1 AND 5);

  -- Supabase : fermer l'API REST automatique
  DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    END IF;
  END $$;
  ```
  (Écrire les 8 blocs tenant en clair, pas de boucle dynamique.)
- [ ] **Step 4:** `tests/global-setup.js` : exécute `npx prisma migrate reset --force --skip-seed` avec l'environnement de `.env.test` (via `child_process.execSync`).
- [ ] **Step 5: Écrire le test** `tests/db/schema.test.js` :
  ```js
  test('RLS activée sur toutes les tables tenant', async () => {
    const rows = await prismaAdmin.$queryRaw`SELECT relname FROM pg_class WHERE relrowsecurity AND relkind='r'`;
    expect(rows.map(r => r.relname).sort()).toEqual(['avis','boutiques','categories','clients_boutique',
      'commande_articles','commande_historique','commandes','moyens_paiement','produits']);
  });
  test('le rôle app_user ne contourne pas la RLS', async () => {
    const [r] = await prismaAdmin.$queryRaw`SELECT rolbypassrls FROM pg_roles WHERE rolname='app_user'`;
    expect(r.rolbypassrls).toBe(false);
  });
  ```
  (`prismaAdmin` vient de Task 3 : pour ce test, importer temporairement `new PrismaClient()` ; il sera remplacé par l'import de `src/core/db/admin` en Task 3.)
- [ ] **Step 6:** `npm test -- tests/db` → PASS.
- [ ] **Step 7: Commit** — `git commit -am "feat(db): schéma Prisma PostgreSQL et politiques RLS par boutique"` (ajouter `prisma/` et `tests/`).

---

### Task 3: Accès aux données : `prismaAdmin`, `withBoutique`, helpers de test

**Files:**
- Create: `src/core/db/client.js`, `src/core/db/admin.js`, `src/core/db/tenant.js`, `src/core/errors.js`, `tests/helpers/db.js`, `tests/helpers/factories.js`, `tests/db/rls.test.js`, `tests/db/imports.test.js`
- Modify: `tests/db/schema.test.js` (importer `prismaAdmin`)

**Interfaces:**
- Produces: `src/core/db/client.js` → `prisma` (instance unique `PrismaClient`, non importable hors `src/core/db/`).
- Produces: `src/core/db/admin.js` → `prismaAdmin` (même instance, exportée sous ce nom).
- Produces: `src/core/db/tenant.js` → `withBoutique(boutiqueId: string, fn: (tx) => Promise<T>, options?: { timeout?: number }): Promise<T>` ; lève `AppError('Boutique invalide', 400, 'BOUTIQUE_INVALIDE')` si `boutiqueId` n'est pas un UUID.
- Produces: `src/core/errors.js` → `class AppError extends Error { constructor(message, statusCode, code) }` avec `isOperational = true`, `status` = `'fail'` (4xx) ou `'error'`.
- Produces: `tests/helpers/db.js` → `resetDb(): Promise<void>` (TRUNCATE … RESTART IDENTITY CASCADE de toutes les tables, puis `ensureDefaults()`), `ensureDefaults()` (formules Starter `{ prix_mensuel: 50000, prix_annuel: 500000, max_produits: 30, ordre: 1 }` et Pro `{ prix_mensuel: 150000, prix_annuel: 1500000, max_produits: null, retirer_mention: true, ordre: 2 }` ; réglages `duree_essai_jours: 14`, `seuil_alerte_jours: 7`, `numero_orange_money_plateforme: ""`), `disconnect()`.
- Produces: `tests/helpers/factories.js` → `creerMarchand(overrides?) → Utilisateur`, `creerBoutique(overrides?) → Boutique` (crée son marchand si absent, statut `essai`, `date_fin_essai` = +14 j), `creerProduit(boutiqueId, overrides?) → Produit`. Toutes via `prismaAdmin`.

- [ ] **Step 1: Écrire les tests qui échouent** `tests/db/rls.test.js` :
  ```js
  beforeEach(resetDb);
  test('sans contexte, app_user ne voit aucun produit', async () => {
    const b = await creerBoutique(); await creerProduit(b.id);
    const rows = await prismaAdmin.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE app_user');
      return tx.produit.findMany();
    });
    expect(rows).toHaveLength(0);
  });
  test('withBoutique(A) ne voit que les produits de A', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await creerProduit(a.id, { nom: 'PA' }); await creerProduit(b.id, { nom: 'PB' });
    const rows = await withBoutique(a.id, tx => tx.produit.findMany());
    expect(rows.map(p => p.nom)).toEqual(['PA']);
  });
  test('withBoutique(A) ne peut pas insérer un produit pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.produit.create({ data: { boutique_id: b.id, nom: 'X', slug: 'x', prix: 1n, stock: 1 } })))
      .rejects.toThrow(/row-level security/);
  });
  test('withBoutique(A) ne peut pas modifier la boutique B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique({ nom: 'B' });
    const res = await withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: b.id }, data: { nom: 'pirate' } }));
    expect(res.count).toBe(0);
  });
  test('withBoutique refuse un identifiant non UUID', async () => {
    await expect(withBoutique('abc', tx => tx.produit.findMany())).rejects.toMatchObject({ statusCode: 400, code: 'BOUTIQUE_INVALIDE' });
  });
  test('withBoutique avec un UUID inexistant ne renvoie rien', async () => {
    const a = await creerBoutique(); await creerProduit(a.id);
    expect(await withBoutique('00000000-0000-4000-8000-000000000000', tx => tx.produit.findMany())).toEqual([]);
  });
  test('le contexte ne fuit pas après la transaction', async () => {
    const a = await creerBoutique(); await creerProduit(a.id);
    await withBoutique(a.id, tx => tx.produit.findMany());
    const [r] = await prismaAdmin.$queryRaw`SELECT current_user AS u, current_setting('app.boutique_id', true) AS b`;
    expect(r.u).not.toBe('app_user'); expect(r.b || '').toBe('');
  });
  ```
- [ ] **Step 2:** `npm test -- tests/db/rls.test.js` → FAIL (modules manquants).
- [ ] **Step 3:** Implémenter `client.js`, `admin.js`, `errors.js`, puis `withBoutique` dans `tenant.js` : validation UUID (regex v1–v5), `prisma.$transaction(async tx => { await tx.$executeRaw\`SELECT set_config('app.boutique_id', ${boutiqueId}, true)\`; await tx.$executeRawUnsafe('SET LOCAL ROLE app_user'); return fn(tx); }, { timeout: options.timeout ?? 10000 })`. Implémenter les helpers de test.
- [ ] **Step 4:** `npm test -- tests/db` → PASS.
- [ ] **Step 5: Écrire le test d'imports** `tests/db/imports.test.js` : parcourt récursivement `src/`, et pour chaque fichier `.js` contenant `core/db/admin` ou `core/db/client` vérifie que son chemin relatif correspond à la liste autorisée des Global Constraints (`core/db/client` : seulement `src/core/db/**`). Message d'échec : `Import interdit de prismaAdmin dans <fichier>`.
- [ ] **Step 6:** `npm test -- tests/db/imports.test.js` → PASS.
- [ ] **Step 7: Commit** — `git commit -m "feat(db): withBoutique (RLS par transaction), prismaAdmin restreint, helpers de test"`

---

### Task 4: Application Express durcie

**Files:**
- Create: `src/app.js`, `src/middlewares/errorHandler.js`, `src/middlewares/rateLimit.js`, `src/middlewares/validate.js`, `tests/app.test.js`
- Modify: `server.js`

**Interfaces:**
- Consumes: `config` (Task 1), `AppError` (Task 3).
- Produces: `createApp(): express.Application` ; route `GET /api/health` → `200 { status: 'ok' }` (fait un `SELECT 1` via `prismaAdmin`, `503 { status: 'error', code: 'DB_INDISPONIBLE' }` si échec).
- Produces: `validate(schema: { body?, params?, query? }: zod)` → middleware ; en cas d'échec `400 { status:'fail', code:'VALIDATION', message:'Données invalides', erreurs: [{ champ, message }] }` ; remplace `req.body`/`req.params`/`req.query` par les valeurs parsées (schémas `.strict()` : champs inconnus refusés).
- Produces: `limiteurConnexion`, `limiteurInscription` (express-rate-limit, valeurs de `config.rateLimit`, réponse `429 { status:'fail', code:'TROP_DE_REQUETES', message:'Trop de tentatives, réessayez plus tard.' }`).
- Produces: `errorHandler` : `AppError` → son statut/code/message ; erreur Prisma `P2002` → `409 { code: 'CONFLIT' }` ; `P2025` → `404 { code: 'INTROUVABLE' }` ; JSON invalide → `400 { code: 'JSON_INVALIDE' }` ; corps trop gros → `413 { code: 'CORPS_TROP_GROS' }` ; autre → `500 { code: 'ERREUR_SERVEUR', message: 'Une erreur interne est survenue.' }`, `stack` seulement si `NODE_ENV=development`.

- [ ] **Step 1: Écrire les tests qui échouent** `tests/app.test.js` :
  ```js
  const app = createApp();
  test('health', async () => { const r = await request(app).get('/api/health'); expect(r.status).toBe(200); expect(r.body).toEqual({ status: 'ok' }); });
  test('route inconnue → 404 JSON', async () => { const r = await request(app).get('/api/nope'); expect(r.status).toBe(404); expect(r.body.code).toBe('ROUTE_INTROUVABLE'); });
  test('en-têtes helmet présents', async () => { const r = await request(app).get('/api/health'); expect(r.headers['x-content-type-options']).toBe('nosniff'); });
  test('CORS : origine autorisée reflétée, autre refusée', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const ko = await request(app).get('/api/health').set('Origin', 'http://evil.com');
    expect(ko.headers['access-control-allow-origin']).toBeUndefined();
  });
  test('corps JSON > 100 ko → 413', async () => {
    const r = await request(app).post('/api/health').set('Content-Type','application/json').send(JSON.stringify({ x: 'a'.repeat(110000) }));
    expect(r.status).toBe(413); expect(r.body.code).toBe('CORPS_TROP_GROS');
  });
  test('JSON invalide → 400', async () => {
    const r = await request(app).post('/api/health').set('Content-Type','application/json').send('{bad');
    expect(r.status).toBe(400); expect(r.body.code).toBe('JSON_INVALIDE');
  });
  test('erreur inattendue → 500 sans stack hors développement', async () => {
    const a = createApp({ extraRoutes: r => r.get('/api/boom', () => { throw new Error('secret'); }) });
    const r = await request(a).get('/api/boom');
    expect(r.status).toBe(500); expect(r.body.stack).toBeUndefined(); expect(r.body.message).not.toMatch('secret');
  });
  test('les BigInt (montants GNF) sont sérialisés en nombres', async () => {
    const a = createApp({ extraRoutes: r => r.get('/api/big', (req, res) => res.json({ prix: 150000n })) });
    expect((await request(a).get('/api/big')).body).toEqual({ prix: 150000 });
  });
  ```
  (`createApp({ extraRoutes })` : option réservée aux tests, appelée avec un `express.Router()` monté sur `/` avant le 404.)
- [ ] **Step 2:** `npm test -- tests/app.test.js` → FAIL.
- [ ] **Step 3:** Implémenter `createApp` : `helmet()`, `cors({ origin: (o, cb) => cb(null, !o || config.corsOrigins.includes(o)) })`, `express.json({ limit: '100kb' })`, `app.set('trust proxy', 1)` (Render), `app.set('json replacer', (k, v) => typeof v === 'bigint' ? Number(v) : v)`, routes, 404 `ROUTE_INTROUVABLE`, `errorHandler`. `server.js` : `createApp().listen(config.port)`. Implémenter `validate` et `rateLimit.js`.
- [ ] **Step 4:** `npm test -- tests/app.test.js` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(api): application Express durcie (helmet, CORS, limites, erreurs JSON)"`

---

### Task 5: Module auth — inscription marchand + boutique, connexion, profil

**Files:**
- Create: `src/modules/auth/auth.routes.js`, `auth.controller.js`, `auth.service.js`, `auth.validation.js`, `src/modules/boutiques/slug.js`, `src/core/jwt.js`, `src/core/password.js`, `src/middlewares/auth.js`, `tests/modules/auth.test.js`, `tests/modules/slug.test.js`
- Modify: `src/app.js` (monter `/api/auth`)

**Interfaces:**
- Consumes: `prismaAdmin`, `AppError`, `validate`, `limiteurConnexion`, `limiteurInscription`, `config`.
- Produces: `slugifier(texte: string): string` ; `validerSlug(slug: string): { ok: true } | { ok: false, code: 'SLUG_INVALIDE'|'SLUG_RESERVE' }` ; `trouverSlugLibre(base: string, tx): Promise<string>` (essaie `base`, puis `base-2`, `base-3`…).
- Produces: `signerJeton({ sub: utilisateurId, role }): string`, `verifierJeton(token): { sub, role }`.
- Produces: `protect` (Bearer obligatoire ; charge `req.user = { id, nom, email, telephone, role }` via `prismaAdmin` ; 401 `NON_AUTHENTIFIE` si absent/invalide/expiré/utilisateur supprimé) et `authorize(...roles)` (403 `ACCES_INTERDIT`).
- Produces: `POST /api/auth/inscription` body `{ nom, email, telephone, mot_de_passe (min 8), boutique: { nom, slug?, ville? } }` → `201 { token, user: { id, nom, email, telephone, role: 'marchand' }, boutique: { id, slug, nom, statut: 'essai', date_fin_essai } }`. Création utilisateur + boutique (formule = formule active d'`ordre` minimal, `date_fin_essai` = maintenant + réglage `duree_essai_jours`) dans **une** transaction `prismaAdmin.$transaction`. Erreurs : 409 `EMAIL_UTILISE`, 400 `SLUG_INVALIDE`/`SLUG_RESERVE`, 409 `SLUG_INDISPONIBLE` (slug fourni déjà pris, y compris course concurrente : `P2002` dont `err.meta.target` contient `slug` ; `P2002` sur `email` → `EMAIL_UTILISE`). Slug absent → `trouverSlugLibre(slugifier(boutique.nom))`.
- Produces: `POST /api/auth/connexion` `{ email, mot_de_passe }` → `200 { token, user, boutique | null }` ; 401 `IDENTIFIANTS_INVALIDES` (même message que l'email existe ou non).
- Produces: `GET /api/auth/moi` (protect) → `200 { user, boutique | null }`.

- [ ] **Step 1: Écrire les tests qui échouent** `tests/modules/slug.test.js` :
  ```js
  test('slugifier', () => {
    expect(slugifier('Épicerie Chez Fanta')).toBe('epicerie-chez-fanta');
    expect(slugifier('  Mode & Style!! 224 ')).toBe('mode-style-224');
  });
  test('validerSlug', () => {
    expect(validerSlug('ab')).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
    expect(validerSlug('admin')).toEqual({ ok: false, code: 'SLUG_RESERVE' });
    expect(validerSlug('Ma-Boutique')).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
    expect(validerSlug('a'.repeat(41))).toEqual({ ok: false, code: 'SLUG_INVALIDE' });
    expect(validerSlug('chez-fanta')).toEqual({ ok: true });
  });
  ```
  et `tests/modules/auth.test.js` (`beforeEach(resetDb)`, payload valide `p()` avec email `awa@mail.com`, boutique `{ nom: 'Épicerie Chez Fanta' }`) :
  - `inscription crée marchand + boutique en essai de 14 jours` : 201, `boutique.slug === 'epicerie-chez-fanta'`, `statut === 'essai'`, `date_fin_essai` à ±1 min de maintenant + 14 j, `user.role === 'marchand'`, pas de `mot_de_passe_hash` dans la réponse.
  - `slug dérivé suffixé si pris` : deuxième inscription (autre email) même nom → `epicerie-chez-fanta-2`.
  - `email en casse mixte déjà utilisé → 409 EMAIL_UTILISE` (`Awa@Mail.com`).
  - `slug fourni réservé → 400 SLUG_RESERVE` ; `slug fourni déjà pris → 409 SLUG_INDISPONIBLE`.
  - `inscriptions simultanées même slug → une 201, une 409 SLUG_INDISPONIBLE` (`Promise.all` de deux requêtes avec `boutique.slug: 'meme-slug'`, emails différents ; statuts triés `[201, 409]`).
  - `échec de création de boutique → aucun utilisateur créé` (slug réservé fourni : `prismaAdmin.utilisateur.count()` reste 0).
  - `champ inconnu (role: 'admin') → 400 VALIDATION`.
  - `connexion OK avec email en majuscules` ; `mauvais mot de passe → 401 IDENTIFIANTS_INVALIDES` ; `email inconnu → 401 IDENTIFIANTS_INVALIDES`.
  - `GET /moi avec jeton → user + boutique` ; `sans jeton → 401 NON_AUTHENTIFIE` ; `jeton d'un utilisateur supprimé → 401 NON_AUTHENTIFIE` ; `jeton signé avec un autre secret → 401`.
  - `11e tentative de connexion en 15 min → 429 TROP_DE_REQUETES`.
- [ ] **Step 2:** `npm test -- tests/modules` → FAIL.
- [ ] **Step 3:** Implémenter `slug.js` (slugifier : `normalize('NFD')`, retrait des diacritiques, minuscules, non-alphanumériques → `-`, tirets en double/aux extrémités supprimés, tronqué à 40).
- [ ] **Step 4:** Implémenter `jwt.js`, `password.js` (bcryptjs, coût 10), `middlewares/auth.js`.
- [ ] **Step 5:** Implémenter le module auth (schémas zod `.strict()`, email `trim().toLowerCase()`, téléphone requis, `mot_de_passe` min 8). Les limiteurs sont instanciés **par app** (dans `createApp`) pour que chaque test parte de compteurs neufs.
- [ ] **Step 6:** `npm test` → PASS (tous les tests).
- [ ] **Step 7: Commit** — `git commit -m "feat(auth): inscription marchand + boutique en essai, connexion, profil"`

---

### Task 6: Résolution et garde de boutique

**Files:**
- Create: `src/modules/boutiques/statut.js`, `src/middlewares/resolveBoutique.js`, `src/middlewares/gardeAbonnement.js`, `src/modules/reglages/reglages.service.js`, `tests/modules/statut.test.js`, `tests/middlewares/boutique.test.js`

**Interfaces:**
- Consumes: `prismaAdmin`, `protect`, `authorize`, `AppError`.
- Produces: `calculerStatut({ date_fin_essai, date_fin_abonnement }, maintenant: Date, seuilAlerteJours: number): 'essai'|'active'|'alerte'|'suspendue'` — règle : si `date_fin_abonnement > maintenant` → `'alerte'` si `date_fin_abonnement - maintenant <= seuil` jours, sinon `'active'` ; sinon si `date_fin_essai > maintenant` → `'essai'` ; sinon `'suspendue'`.
- Produces: `lireReglage(cle: string): Promise<any>` (via `prismaAdmin`, cache mémoire 60 s, `viderCacheReglages()` pour les tests).
- Produces: `resolveBoutiqueFromSlug` (lit `req.params.slug`, 404 `BOUTIQUE_INTROUVABLE`, place `req.boutique`), `resolveBoutiqueFromUser` (après `protect` + `authorize('marchand')`, boutique dont `proprietaire_id = req.user.id`, 404 `BOUTIQUE_INTROUVABLE`).
- Produces: `gardeAbonnement` : recalcule le statut avec `calculerStatut` ; s'il diffère du statut stocké, le met à jour ; 403 `BOUTIQUE_BLOQUEE` (message « Votre boutique a été bloquée. Contactez le support. ») si `bloquee_par_admin` ; 403 `BOUTIQUE_SUSPENDUE` (message « Votre abonnement a expiré. Renouvelez-le pour réactiver votre boutique. ») si `suspendue` ; sinon `req.boutique.statut` à jour et, si `'alerte'`, en-tête `X-Abonnement-Alerte: <jours restants>`.
- Produces: helper `estDisponible(boutique): boolean` (= non bloquée et statut ≠ `suspendue`) exporté par `statut.js`, pour la vitrine (plan 2).

- [ ] **Step 1: Écrire les tests qui échouent** `tests/modules/statut.test.js` (date fixe `M = new Date('2026-12-07T12:00:00Z')`, `j(n)` = M + n jours) :
  ```js
  test.each([
    [{ date_fin_essai: j(10), date_fin_abonnement: null }, 'essai'],
    [{ date_fin_essai: j(-1), date_fin_abonnement: null }, 'suspendue'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(20) }, 'active'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(7) }, 'alerte'],
    [{ date_fin_essai: j(-30), date_fin_abonnement: j(-0.01) }, 'suspendue'],
    [{ date_fin_essai: j(5), date_fin_abonnement: j(60) }, 'active'],
  ])('%o → %s', (b, attendu) => expect(calculerStatut(b, M, 7)).toBe(attendu));
  ```
  `tests/middlewares/boutique.test.js` — monter via `createApp({ extraRoutes })` des routes de test `GET /t/vitrine/:slug` (resolveBoutiqueFromSlug → renvoie `req.boutique.slug`) et `GET /t/marchand` (protect, authorize('marchand'), resolveBoutiqueFromUser, gardeAbonnement → renvoie `{ id, statut }`) :
  - slug inexistant → 404 `BOUTIQUE_INTROUVABLE` ; slug existant → 200.
  - marchand en essai → 200 `statut: 'essai'`.
  - essai expiré (date_fin_essai à -1 j, statut stocké `essai`) → 403 `BOUTIQUE_SUSPENDUE` **et** statut stocké en base devenu `suspendue`.
  - `bloquee_par_admin: true` → 403 `BOUTIQUE_BLOQUEE` même avec abonnement valide.
  - abonnement à 3 jours → 200 et en-tête `X-Abonnement-Alerte: 3`.
  - utilisateur `admin` sur `/t/marchand` → 403 `ACCES_INTERDIT`.
  - marchand A n'obtient jamais la boutique de B (deux boutiques, jeton de A → `id` de A).
- [ ] **Step 2:** `npm test -- tests/modules/statut.test.js tests/middlewares` → FAIL.
- [ ] **Step 3:** Implémenter `statut.js`, `reglages.service.js`, les deux middlewares.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(boutiques): résolution par slug/propriétaire, calcul de statut et garde d'abonnement"`

---

### Task 7: Seed minimal, création d'admin et CI

**Files:**
- Create: `prisma/seed.js`, `scripts/createAdmin.js` (réécrit), `.github/workflows/ci.yml` (racine du dépôt), `tests/scripts/seed.test.js`
- Modify: `package.json` (`"prisma": { "seed": "node prisma/seed.js" }`, scripts `db:migrate` = `prisma migrate deploy`, `db:seed` = `prisma db seed`, `admin:create` = `node scripts/createAdmin.js`), `README.md` (racine : section « Démarrage » réécrite pour PostgreSQL/Supabase et Docker de test)

**Interfaces:**
- Consumes: `ensureDefaults` — déplacer sa logique dans `src/modules/reglages/defaults.js` → `appliquerDefauts(prisma): Promise<void>` (idempotent, `upsert`), réutilisée par `tests/helpers/db.js` et `prisma/seed.js`.
- Produces: `prisma/seed.js` : `appliquerDefauts` + admin depuis `ADMIN_EMAIL`/`ADMIN_PASSWORD` si définis. (Les boutiques de démo arrivent au plan 8.)
- Produces: `scripts/createAdmin.js --email <e> --nom <n>` : lit le mot de passe depuis `ADMIN_PASSWORD` (jamais en argument), crée ou promeut l'utilisateur en `admin`.

- [ ] **Step 1: Écrire le test qui échoue** `tests/scripts/seed.test.js` : après `resetDb()` sans défauts (TRUNCATE seul), appeler deux fois `appliquerDefauts(prismaAdmin)` → `formule.count() === 2`, `reglagePlateforme` contient `duree_essai_jours = 14` et `seuil_alerte_jours = 7`.
- [ ] **Step 2:** `npm test -- tests/scripts` → FAIL.
- [ ] **Step 3:** Implémenter `defaults.js`, `prisma/seed.js`, `scripts/createAdmin.js` ; brancher `tests/helpers/db.js` sur `appliquerDefauts`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Écrire `.github/workflows/ci.yml` : déclenché sur `push` et `pull_request` ; job `backend` (Node 20, service `postgres:16` exposé sur `54329` avec `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=conakry_test`, `working-directory: conakrymarket-backend`, `npm ci`, `npx prisma generate`, `npm test`) ; job `frontend` (`npm ci`, `npm run build` dans `conakrymarket-frontend`).
- [ ] **Step 6:** Vérifier localement : `npm run db:test:down && npm run db:test:up && npm test` → tous les tests PASS.
- [ ] **Step 7: Commit** — `git commit -m "feat: seed des réglages/formules, script admin, CI GitHub Actions"`

---

## Fin du plan 1 — résultat attendu

- `npm test` vert sur un PostgreSQL réel, incluant les tests d'isolation RLS.
- API disponible : `/api/health`, `/api/auth/{inscription,connexion,moi}`.
- Le frontend actuel ne fonctionne plus contre ce backend (ses routes `/api/produits` etc. ont disparu) : c'est attendu, il est reconnecté au plan 7. Travailler sur une branche `refonte/multi-boutiques`, sans déployer `main` avant la fin du plan 8.

## Notes héritées pour les plans 2 à 8 (issues de l'exécution du plan 1)

- `app_user` n'a aucun droit sur `abonnements` et `notifications`, et `prismaAdmin` n'est pas autorisé dans `modules/abonnements` ni `modules/vitrine` : décider (politiques RLS dédiées ou extension de l'allowlist) en écrivant les plans 2, 4 et 6.
- `produits.categorie_id`, `commandes.client_id`, `commande_articles.produit_id` sont des FK composites `NoAction` : mettre la colonne à `null` explicitement (jamais `disconnect` Prisma, qui viderait `boutique_id`) avant de supprimer le parent.
- Toute nouvelle colonne de `boutiques` modifiable par le marchand doit être ajoutée au `GRANT UPDATE (...)` par colonne de `app_user`.
- Les mises à jour de `statut` utilisent `updateMany({ where: { id, statut: ancien } })` ; le job horaire (plan 4) garde le statut stocké à jour pour `estDisponible`.
- Les montants `BigInt` sont sérialisés en `Number` s'ils sont sûrs, sinon en chaîne : à documenter côté frontend (plan 7).
- Déploiement (plan 8) : `service_role` Supabase contourne la RLS (clé secrète) ; vérifier `NODE_ENV=production` sur Render et le nombre de proxys (`trust proxy`, clé des limiteurs) ; `connection_limit` ≈ 5.
- `prisma migrate reset` est refusé aux agents IA sans accord écrit de l'utilisateur : les tests utilisent `migrate deploy` + `resetDb()` (TRUNCATE).
- Petits points différés (non bloquants) : défaut BDD de `modifie_le`, `CHECK (email = lower(email))`, erreurs 4xx de body-parser renvoyées en 500, log manquant dans `/api/health`, `Bearer` sensible à la casse, `max(72)` en caractères et non en octets, `arg()` de `createAdmin`, groupe `concurrency` et contrôle de dérive des migrations en CI.
