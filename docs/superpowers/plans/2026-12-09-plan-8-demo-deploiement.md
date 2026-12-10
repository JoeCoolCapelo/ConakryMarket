# Plan 8 — Démo, durcissement et déploiement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendre la plateforme déployable et présentable. Il faut :
- un seed de démonstration complet ;
- le frontend construit servi par le backend, avec aperçu Open Graph des liens `/b/<slug>` ;
- les derniers durcissements notés dans les plans 2 à 7 ;
- un déploiement Render + Supabase décrit pas à pas et vérifié en local en mode production.

**Architecture:**
- **Un seul service Render** (Node). Le build installe les deux dossiers et construit le frontend. Avant chaque déploiement, `prisma migrate deploy` s'exécute. Express sert ensuite l'API `/api/*`, les fichiers construits de `conakrymarket-frontend/dist` et l'`index.html` pour toutes les autres routes.
- **Aperçu des liens `/b/:slug*` :** pour ces routes, le serveur injecte dans `index.html` le titre, la description et l'image de la boutique. Le frontend et l'API ont ainsi la même origine : pas de CORS en production, et `FRONTEND_URL` est l'URL du service.
- **Base de données :** Supabase, utilisé comme PostgreSQL géré, sans autre service Supabase.

**Tech Stack:** Express 4, Prisma 6, PostgreSQL 16 / Supabase, Jest 30 + Supertest 7, React 18 / Vite 5 / Vitest, Render (blueprint `render.yaml`), Brevo, Cloudinary.

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md`, sections suivantes :
- §2.2 (aperçu WhatsApp et Facebook) ;
- §7.5 (sécurité) et §7.6 (Open Graph : le frontend construit est servi par le backend) ;
- §7.8 (seed : 1 admin, formules, réglages, 3 boutiques de démonstration avec catégories, produits, commandes à différents statuts, clients et avis ; `scripts/createAdmin.js` réécrit avec Prisma) ;
- §7.10 (Supabase : pooler en mode transaction pour l'application, connexion directe pour les migrations, région Europe identique à celle de Render, accès `anon`/`authenticated` révoqué) ;
- §8 (pages vitrine légères).

**Notes reprises des plans précédents** (sections « Plan 8 » à la fin des plans 2, 4, 5, 6 et 7) :
- limiteur de lecture tolérant sur `/api/vitrine` ;
- vrai IP client derrière Render (`trust proxy` déjà réglé à 1) ;
- arrêt propre qui attend la tâche en cours et journalise l'erreur de `server.close` ;
- mémoire de 60 s pour `/api/public/chiffres`, et `Cache-Control` sur `/api/public/formules` ;
- doublons de noms de formule à la casse près, à vérifier avant de migrer ;
- variables Brevo, SPF et DKIM ;
- limite horaire du mot de passe oublié par compte ;
- jeton non envoyé sur `/auth/connexion` ;
- bundle de la vitrine allégé.

## Global Constraints

- **Branche et opérations interdites.** Branche `refonte/multi-boutiques`. Pas de push ni de merge.
  - Jamais de `prisma migrate reset`.
  - Jamais la base de test comme base fantôme (shadow).
  - Jamais de commande contre une base distante (Supabase) depuis ce plan : le déploiement réel est fait par le concepteur en suivant le guide.
- **Commits.** Un commit par tâche, arbre propre.
- **Tests.**
  - Backend : `npm test` (Jest, `--runInBand`, base Docker sur le port 54329), un seul processus Jest à la fois.
  - Frontend : `npm test` (Vitest) et `npm run build`.
- **Accès à la base.** `prismaAdmin` n'est importé que dans les dossiers autorisés : `src/modules/{admin,auth,public,reglages}/**`, `src/jobs/**`, `src/middlewares/{resolveBoutique,gardeAbonnement}.js`, `src/core/db/**`, `prisma/seed.js`, `scripts/**` et `tests/**`. Le nouveau module web (Task 2) lit la boutique via un service de `src/modules/public/`.
- **Format des erreurs API inchangé :** `{status, code, message, erreurs?, details?}`.
- **Secrets.** Aucun secret dans le dépôt ni dans les journaux. Les mots de passe de démo viennent de variables d'environnement (`DEMO_PASSWORD`, `ADMIN_PASSWORD`) et ne sont jamais affichés.
- **Données de démo :**
  - les emails se terminent par `@demo.conakrymarket.test` ;
  - les téléphones sont au format guinéen ;
  - les images sont les URL Unsplash de `conakrymarket-backend/legacy/scripts/seed.js` (aucune image Cloudinary n'existe dans l'ancien code ; `imageOptimisee` laisse ces URL intactes).
- **Textes** en français. Montants en GNF.

## Review Focus

1. **Le seed est relancé sur une base qui contient déjà la démo.** Rien n'est dupliqué : mêmes boutiques, mêmes numéros de commande. Les données réelles d'un commerçant non démo ne sont jamais touchées. Test dans la Task 1.
2. **Le seed de démo est lancé par erreur en production.** Il refuse, sauf si `SEED_DEMO=true` est explicitement défini. Les formules, les réglages et l'admin restent créés. Test dans la Task 1.
3. **Un lien `/b/<slug>` partagé sur WhatsApp** donne le nom, la description et le logo de la boutique dans les balises Open Graph. Si le nom contient `<script>` ou des guillemets, ils sont échappés. Une boutique inconnue ou indisponible donne l'`index.html` neutre de la plateforme. Test dans la Task 2.
4. **Une route frontend profonde rechargée** (`/dashboard/commandes/42`, `/b/x/suivi/jeton`) renvoie l'`index.html`. Une route `/api/inconnue` renvoie le 404 JSON de l'API, jamais du HTML. Un fichier `/assets/*.js` absent renvoie un 404, pas l'`index.html`. Test dans la Task 2.
5. **Le service redémarre pendant un envoi d'emails.** L'arrêt attend la fin de la tâche en cours, dans la limite du délai de 10 s, avant de fermer la base. Test dans la Task 3.

---

### Task 1: Seed de démonstration et `createAdmin`

**Files:**
- Modify: `conakrymarket-backend/prisma/seed.js`, `conakrymarket-backend/.env.example`
- Create: `conakrymarket-backend/prisma/demo/{donnees,creerDemo}.js`, `conakrymarket-backend/tests/scripts/seed.demo.test.js`
- Check: `conakrymarket-backend/scripts/createAdmin.js` (déjà réécrit avec Prisma ; vérifier, ne pas réécrire)

**Interfaces:**
- Produces: `executerSeed(prisma, env)`. Elle applique toujours les formules et les réglages par défaut, puis l'admin si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont définis. Elle appelle ensuite `creerDemo(prisma, { motDePasse })` si les deux conditions suivantes sont réunies :
  - `env.SEED_DEMO === 'true'`, ou `NODE_ENV` différent de `production` ;
  - `env.DEMO_PASSWORD` est défini (8 caractères au moins). Sinon : message « Démo ignorée : DEMO_PASSWORD absent ».
- Produces: `creerDemo(prisma, { motDePasse }) → { boutiques: 3, produits, commandes, avis }`. La fonction est idempotente. La clé naturelle est le slug de la boutique : si la boutique existe déjà, elle est laissée telle quelle et la fonction compte ce qui existe.
- Produces: les données de démo dans `donnees.js` (constantes pures, sans accès à la base).
  - **Trois boutiques :**

    | Slug | Thème | Formule | Couleur |
    |---|---|---|---|
    | `mode-fanta` | Mode | Pro | `#D9480F` |
    | `tech-kaloum` | Électronique | Starter | `#1971C2` |
    | `marche-madina` | Alimentation | Starter | `#2F9E44` |

  - **Chaque boutique a :**
    - un propriétaire `marchand` (email `<slug>@demo.conakrymarket.test`) ;
    - le statut `active`, avec une fin d'abonnement à J+60 ;
    - une description, un téléphone et un WhatsApp ;
    - les moyens de paiement `especes_livraison` et `orange_money`, avec un numéro ;
    - 3 catégories et 6 produits (au moins 2 mis en avant, 1 avec un prix barré, 1 en rupture de stock) ;
    - 4 clients ;
    - 6 commandes réparties sur les statuts `nouvelle`, `confirmee`, `payee`, `livree` (2) et `annulee`, avec un historique horodaté cohérent et des dates étalées sur les 30 derniers jours ;
    - 3 avis sur des articles de commandes `livree`, dont 1 masqué.
  - **Réglage `boutiques_vitrines` :** les 3 identifiants, dans l'ordre ci-dessus.
  - **Une boutique supplémentaire `essai-demo`**, en `essai` (fin d'essai à J+10), sans commande, pour montrer le guide de démarrage.
- Rule: les commandes passent par les services métier (création puis changements de statut) quand c'est possible, pour respecter le stock et les compteurs. Sinon, elles sont écrites sous `withBoutique` de la même façon. Les numéros `CMD-0001`… et les jetons de suivi sont générés comme en production.

- [ ] **Step 1: Tests qui échouent** dans `tests/scripts/seed.demo.test.js` :
  - **Volumes :** après `executerSeed(prismaAdmin, { NODE_ENV: 'test', DEMO_PASSWORD: 'demo-pass-123' })`, on compte 4 boutiques démo, 18 produits pour les 3 boutiques actives, 18 commandes dont 6 `livree`, et 9 avis dont 3 masqués. `boutiques_vitrines` contient 3 identifiants.
  - **Idempotence :** un second appel ne change aucun compte.
  - **Données réelles :** une boutique non démo créée avant le seed est inchangée (même `modifie_le`, mêmes produits).
  - **Production :** `NODE_ENV: 'production'` sans `SEED_DEMO` → aucune boutique démo, mais les formules existent. Avec `SEED_DEMO: 'true'`, la démo est créée.
  - **Sans mot de passe :** sans `DEMO_PASSWORD`, aucune boutique démo, et aucune erreur.
  - **Connexion :** `POST /api/auth/connexion` avec `mode-fanta@demo.conakrymarket.test` et le mot de passe de démo → 200, rôle `marchand`.
  - **Vitrine :** `GET /api/vitrine/mode-fanta` → `disponible: true`. `GET /api/public/boutiques-vitrines` → 3 boutiques.
  - **Cohérence du stock :** pour chaque produit, le stock vaut le stock initial moins les quantités des commandes non annulées.
- [ ] **Step 2: Lancer** `npm test -- -i tests/scripts/seed.demo.test.js`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Ajouter `DEMO_PASSWORD` et `SEED_DEMO` commentés dans `.env.example`.
- [ ] **Step 4: Lancer** le test ciblé, puis la suite complète une fois. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(seed): démonstration avec trois boutiques, commandes, clients et avis, idempotente et refusée en production sans SEED_DEMO`.

### Task 2: Frontend servi par le backend et aperçu Open Graph

**Files:**
- Create: `conakrymarket-backend/src/web/{frontend,openGraph}.js`, `conakrymarket-backend/src/modules/public/apercuBoutique.service.js`, `conakrymarket-backend/tests/web/{frontend,openGraph}.test.js`, `conakrymarket-backend/tests/fixtures/dist/{index.html,assets/app-test.js}`
- Modify: `conakrymarket-backend/src/app.js`, `conakrymarket-backend/src/core/config.js` (`frontendDist`, défaut `path.resolve(__dirname, '../../../conakrymarket-frontend/dist')`, surchargeable par `FRONTEND_DIST`), `conakrymarket-frontend/index.html` (balises Open Graph par défaut)

**Interfaces:**
- Produces: `apercuBoutique(slug) → { nom, description, image } | null`, via `prismaAdmin`.
  - `null` si la boutique est inconnue, ou si elle n'est pas disponible (même règle que `GET /api/vitrine/:slug`, réutiliser son calcul).
  - `image` : le logo, sinon la bannière, sinon `null`.
  - `description` : celle de la boutique, sinon « Commandez en ligne chez <nom> ».
- Produces: `injecterOpenGraph(html, { titre, description, image, url }) → string`.
  - Elle remplace le `<title>` et les balises `og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `twitter:card` délimitées dans `index.html` par les commentaires `<!--og:debut-->` et `<!--og:fin-->`.
  - Toutes les valeurs sont échappées pour un attribut HTML (`& < > " '`).
  - L'image est absolue : les URL `http(s)` sont gardées, les autres sont ignorées.
- Produces: `monterFrontend(app, { dossier })`, monté dans `createApp` **après** les routes `/api` et avant le 404 de l'API.
  - Il ne s'active que si `dossier/index.html` existe. Sinon rien n'est monté et la suite de tests existante ne change pas.
  - **Fichiers statiques :** `express.static(dossier, { index: false })`. Les fichiers `/assets/*` ont `Cache-Control: public, max-age=31536000, immutable`.
  - **`GET` hors `/api/*` et hors fichier existant :** réponse `index.html` avec `Cache-Control: no-cache`.
    - Pour `/b/:slug` et ses sous-chemins, l'`index.html` reçoit l'Open Graph de la boutique (`url` = `config.frontendUrl + req.path`).
    - Pour les autres chemins, l'`index.html` est servi tel quel, avec les balises neutres de la plateforme.
  - **Chemins contenant un point** (`/assets/absent.js`, `/favicon.png`) : 404 texte, pas l'`index.html`.
  - **`/api/*` inconnu :** reste le 404 JSON `ROUTE_INTROUVABLE`.
- Produces: une CSP `helmet` compatible avec le frontend :
  - `default-src 'self'` ;
  - `img-src 'self' data: https://res.cloudinary.com https://images.unsplash.com` ;
  - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` ;
  - `font-src 'self' https://fonts.gstatic.com` ;
  - `script-src 'self'` ;
  - `connect-src 'self'` ;
  - `frame-ancestors 'none'`.
- Produces: la balise `<!--og:debut-->…<!--og:fin-->` dans `conakrymarket-frontend/index.html`, avec titre « ConakryMarket — Créez votre boutique en ligne » et description commerciale. L'image par défaut est `/logo.jpg` : elle reste relative en développement et est rendue absolue par le serveur avec `config.frontendUrl`.

- [ ] **Step 1: Tests qui échouent** (avec `FRONTEND_DIST` pointant sur `tests/fixtures/dist`) :
  - **Route profonde :** `GET /dashboard/commandes/42` → 200 `text/html` avec `Cache-Control: no-cache`.
  - **API inconnue :** `GET /api/inconnue` → 404 JSON `ROUTE_INTROUVABLE`.
  - **Fichiers statiques :** `GET /assets/app-test.js` → 200 avec `immutable` ; `GET /assets/absent.js` → 404, et le corps ne contient pas `<html`.
  - **Open Graph d'une boutique :** une boutique « Chez <Fanta> "&" Fils », avec un logo `https://res.cloudinary.com/x/logo.png`, donne pour `GET /b/<slug>` et `GET /b/<slug>/produits` des balises `og:title` et `<title>` avec le nom échappé (`&lt;Fanta&gt; &quot;&amp;&quot;`), et `og:image` égal au logo.
  - **Boutique non concernée :** une boutique bloquée et un slug inconnu donnent l'Open Graph neutre de la plateforme.
  - **Sans dossier construit :** si `FRONTEND_DIST` pointe vers un dossier absent, `GET /dashboard` → 404 JSON. Le comportement d'aujourd'hui est conservé.
  - **Échappement unitaire :** `injecterOpenGraph` échappe `' " < > &` et ignore une image `javascript:alert(1)`.
  - **CSP :** l'en-tête `content-security-policy` contient `img-src 'self' data: https://res.cloudinary.com https://images.unsplash.com`.
- [ ] **Step 2: Lancer** `npm test -- -i tests/web`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Ajouter `FRONTEND_DIST` (facultatif) à `.env.example`.
- [ ] **Step 4: Lancer** les tests ciblés et la suite backend complète, puis `npm run build` dans le frontend. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(web): frontend construit servi par le backend, aperçu Open Graph des boutiques et CSP`.

### Task 3: Durcissements de production

**Files:**
- Modify: `conakrymarket-backend/src/modules/public/{accueil,formules}.routes.js`, `conakrymarket-backend/src/modules/vitrine/vitrine.routes.js`, `conakrymarket-backend/src/middlewares/rateLimit.js`, `conakrymarket-backend/src/core/config.js`, `conakrymarket-backend/src/modules/auth/auth.service.js` (mot de passe oublié), `conakrymarket-backend/src/jobs/planificateur.js`, `conakrymarket-backend/server.js`, `conakrymarket-backend/.env.example`
- Create: `conakrymarket-backend/scripts/verifierFormules.js`, tests dans `conakrymarket-backend/tests/{modules,jobs,scripts}/`

**Interfaces:**
- Produces: mémoire de `/api/public/chiffres`. La réponse est gardée 60 s en mémoire du processus et expose `invaliderChiffres()` pour les tests. Les réponses gardent `Cache-Control: public, max-age=300`.
- Produces: `/api/public/formules` reçoit `Cache-Control: public, max-age=300`.
- Produces: `creerLimiteurLectureVitrine()`, une limite par IP de 300 requêtes par minute, réglable par `RATE_LIMIT_VITRINE_MAX` et `RATE_LIMIT_VITRINE_WINDOW_MS`, montée sur les `GET` de `/api/vitrine`. Les limiteurs de commande et d'avis sont inchangés.
- Produces: limite horaire du mot de passe oublié. Au plus 5 emails de réinitialisation par compte et par heure glissante, comptés sur la file `notifications` (type de réinitialisation, `destinataire_utilisateur_id`, `cree_le` > now − 1 h). Au-delà, la réponse reste le 200 générique et rien n'est enfilé.
- Produces: `demarrerTaches()` renvoie `arreter(): Promise<void>`. Cette fonction stoppe les minuteries et attend la fin de la tâche en cours, s'il y en a une. `server.js` l'attend avant `prismaAdmin.$disconnect()`. Le délai global de 10 s reste en place. L'erreur de `server.close` est journalisée.
- Produces: `node scripts/verifierFormules.js` liste les formules dont `lower(nom)` est en double et sort avec le code 1 s'il y en a. Il sert à vérifier une base avant de lui appliquer l'index `formules_nom_lower_key` (déjà appliqué en local).

- [ ] **Step 1: Tests qui échouent.**
  - **Mémoire des chiffres :** deux `GET /api/public/chiffres`, avec une boutique créée entre les deux, donnent le même résultat. Après `invaliderChiffres()`, le résultat change.
  - **Cache des formules :** `GET /api/public/formules` porte `Cache-Control: public, max-age=300`.
  - **Limite de lecture :** avec `RATE_LIMIT_VITRINE_MAX=3`, la 4ᵉ lecture vitrine donne 429, mais une commande reste possible (le limiteur de commande est séparé).
  - **Mot de passe oublié :** la 6ᵉ demande dans l'heure pour le même compte n'enfile rien et répond le même 200. Pour un autre compte, la demande reste possible. Les demandes espacées de moins de 2 min obéissent toujours à la règle existante (avancer `cree_le` dans le test plutôt qu'attendre).
  - **Arrêt propre :** avec une tâche factice qui dure 300 ms, `arreter()` ne se résout qu'après sa fin.
  - **Doublons de formules :** `verifierFormules` sur une base sans doublon sort avec le code 0 ; avec un doublon simulé dans une table temporaire ou par un module simulé, il sort avec le code 1 et nomme les formules.
- [ ] **Step 2: Lancer** les tests ciblés. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Documenter les nouvelles variables dans `.env.example`.
- [ ] **Step 4: Lancer** les tests ciblés, puis la suite complète une fois. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(prod): mémoire des chiffres, cache des formules, limite de lecture vitrine, limite horaire du mot de passe oublié et arrêt propre attendant les tâches`.

### Task 4: Frontend allégé et session

**Files:**
- Modify: `conakrymarket-frontend/src/routes/AppRoutes.jsx`, `conakrymarket-frontend/src/services/api.js`, les pages et composants de la vitrine qui importent `framer-motion`, `conakrymarket-frontend/vite.config.js` (si un découpage manuel est nécessaire), les tests associés dans `src/test/`

**Interfaces:**
- Produces: un découpage du bundle.
  - Les pages plateforme (`Home`, `Register`, `Login`, `MotDePasseOublie`, `ReinitialiserMotDePasse`) sont chargées à la demande.
  - Le chemin de la vitrine (`VitrineLayout` et les pages `vitrine/*`) n'importe plus `framer-motion`. Les animations y sont remplacées par des transitions CSS Tailwind (`transition`, `hover:`) au rendu équivalent.
  - Objectif mesuré dans `npm run build` : chunk d'entrée sous 250 kB (non compressé), sans l'avertissement des 500 kB.
- Produces: l'intercepteur de requêtes n'ajoute plus `Authorization` sur `POST /auth/connexion`, `/auth/inscription`, `/auth/mot-de-passe-oublie` et `/auth/reinitialiser-mot-de-passe`. Un mauvais mot de passe ne déconnecte donc plus une session existante.

- [ ] **Step 1: Tests qui échouent.**
  - **En-tête d'authentification :** avec un `token` dans `localStorage`, la requête `connexion` part sans `Authorization`, et `moi` part avec.
  - **Mauvais mot de passe :** un 401 `IDENTIFIANTS_INVALIDES` sur `/connexion` laisse `token` et `utilisateur` en place.
  - **Bundle :** un test lit `dist/` après `npm run build` (script `npm run verifier:bundle` en Node, hors Vitest) et échoue si un fichier JS d'entrée dépasse 250 kB, ou si le chunk de `VitrineLayout` importe `framer-motion`.
- [ ] **Step 2: Lancer** les tests et le script. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Ajouter `verifier:bundle` au job frontend de la CI, après `npm run build`.
- [ ] **Step 4: Lancer** `npm test`, `npm run build` et `npm run verifier:bundle`. Attendu : PASS.
- [ ] **Step 5: Commit** `perf(front): pages plateforme à la demande, vitrine sans framer-motion, jeton absent des routes de connexion`.

### Task 5: Blueprint Render, guide de déploiement et répétition en mode production

**Files:**
- Create: `render.yaml` (racine), `docs/deploiement.md`, `conakrymarket-backend/scripts/verifierConfig.js`
- Modify: `README.md` (lien vers le guide), `conakrymarket-backend/package.json` (scripts), `.github/workflows/*.yml` (si besoin)

**Interfaces:**
- Produces: `render.yaml`, un service `web` Node.
  - **Région :** `frankfurt`.
  - **Build :** `cd conakrymarket-frontend && npm ci && npm run build && cd ../conakrymarket-backend && npm ci && npx prisma generate`.
  - **Avant chaque déploiement :** `cd conakrymarket-backend && npx prisma migrate deploy` (`preDeployCommand`). Render ne propose cette commande que sur les offres payantes : le guide indique, pour l'offre gratuite, de l'ajouter à la fin du build.
  - **Démarrage :** `cd conakrymarket-backend && node server.js`.
  - **Contrôle de santé :** `/api/health`.
  - **Variables :**
    - `NODE_ENV=production` ;
    - `JWT_SECRET` généré par Render ;
    - en `sync: false` : `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, `CORS_ORIGINS`, `CLOUDINARY_*`, `BREVO_API_KEY`, `BREVO_EXPEDITEUR_EMAIL` ;
    - `BREVO_EXPEDITEUR_NOM=ConakryMarket` ;
    - `TACHES_ACTIVES=true`.
- Produces: `node scripts/verifierConfig.js`. Il charge `src/core/config` avec l'environnement courant et affiche la liste des réglages présents ou absents, **sans aucune valeur**. Exemple : « BREVO_API_KEY : absente → emails écrits dans les journaux ». Il sort avec le code 1 si la configuration de production est invalide.
- Produces: `docs/deploiement.md`, un guide en français, étape par étape :
  1. **Supabase :**
     - projet en région Europe, Francfort comme Render ;
     - `DATABASE_URL` : pooler en mode transaction, avec `?pgbouncer=true&connection_limit=5` ;
     - `DIRECT_URL` : connexion directe ;
     - vérification que les rôles `anon` et `authenticated` n'ont aucun droit, ce que fait la migration RLS ;
     - avant toute base contenant déjà des formules, `node scripts/verifierFormules.js`.
  2. **Render :**
     - blueprint `render.yaml` ;
     - variables à saisir ;
     - `FRONTEND_URL` et `CORS_ORIGINS` = URL du service ;
     - plan payant conseillé pour éviter la mise en veille, sinon les tâches planifiées s'arrêtent pendant la veille.
  3. **Premier déploiement :** les migrations s'exécutent avant le déploiement. Ensuite, dans le shell Render :
     - `ADMIN_PASSWORD=… node scripts/createAdmin.js --email … --nom …` ;
     - en option, la démo : `SEED_DEMO=true DEMO_PASSWORD=… npm run db:seed`.
  4. **Brevo :** domaine expéditeur, enregistrements SPF et DKIM, adresse vérifiée, clé API.
  5. **Cloudinary :** les trois variables.
  6. **Vérifications après déploiement :**
     - `/api/health` ;
     - page d'accueil ;
     - `/b/mode-fanta` ;
     - aperçu du lien dans le débogueur de partage Facebook ou dans WhatsApp ;
     - un email de mot de passe oublié reçu.
  7. **Retour arrière :** redéployer le commit précédent. Les migrations ne sont pas annulées automatiquement.
- Produces: une répétition locale en mode production, faite par le contrôleur :
  1. `npm run build` dans le frontend ;
  2. backend avec `NODE_ENV=production`, sur la base locale `conakry_dev`, avec `FRONTEND_URL=http://localhost:5000` et `CORS_ORIGINS=http://localhost:5000` ;
  3. seed de démo ;
  4. dans le navigateur, sur `http://localhost:5000` : accueil, `/b/mode-fanta`, une commande, le dashboard de `mode-fanta`, l'admin ;
  5. `curl` de `/b/mode-fanta` pour lire les balises Open Graph.

- [ ] **Step 1:** Écrire `render.yaml`, `verifierConfig.js` (avec un test Jest : en production, sans `FRONTEND_URL`, il sort avec le code 1 ; aucune valeur de secret n'apparaît dans la sortie) et `docs/deploiement.md`.
- [ ] **Step 2:** Lancer le test de `verifierConfig`, puis la suite backend complète. Attendu : PASS.
- [ ] **Step 3: Commit** `chore(deploiement): blueprint Render, vérification de la configuration et guide de déploiement`.
- [ ] **Step 4: Répétition en mode production**, faite par le contrôleur. Chaque anomalie est corrigée dans son propre commit.

---

## Fin du plan 8 — résultat attendu

- La démo complète s'installe en une commande, sans risque pour les données réelles.
- Un seul service Render sert l'API et le frontend, et les liens `/b/<slug>` partagés affichent le nom et le logo de la boutique.
- Les durcissements notés depuis le plan 2 sont faits.
- Le guide permet au concepteur de déployer sur Supabase et Render sans aide.
- La branche `refonte/multi-boutiques` est prête à être fusionnée : la décision de fusion ou de PR revient au concepteur.

## Ajouts après la relecture finale du plan 8

Commits : 8c0d7f4 (démo), e99c8e9 (frontend servi + Open Graph + CSP), ff91654 (durcissements), 3348e1d (frontend allégé), 3cf1813 et 1b3db27 (déploiement), d8ab100 (relecture finale).

Corrections de la relecture finale (d8ab100) :
- Le seed ne considère comme hors production qu'un `NODE_ENV` explicitement `development` ou `test` ; sinon la démo exige `SEED_DEMO=true`. Le guide (offre gratuite) n'utilise jamais le `.env` local, lit les mots de passe avec `read -rs` et efface les variables à la fin.
- Une boutique de démo est créée `suspendue`, passe `active` à la fin, et est supprimée si la création échoue ; une nouvelle exécution la reconstruit.
- Les emails vers `@demo.conakrymarket.test` sont ignorés (marqués envoyés sans appel à Brevo). Le guide explique le vieillissement de la démo et comment la rafraîchir (DELETE SQL ciblé sur les slugs de démo).
- `og:image` retombe sur `/logo.jpg` quand la boutique n'a ni logo ni bannière.
- La limite de lecture vitrine s'applique aussi aux pages HTML `/b/<slug>`.
- `ProductCard` ne remplace l'image qu'une fois ; README : `verifier:bundle` ; arrêt du serveur : fermeture HTTP et attente des tâches en parallèle.

Décisions prises pendant l'exécution :
- `prisma/demo/*` reçoit le client Prisma en paramètre et n'importe jamais `prismaAdmin`.
- `boutiques_vitrines` n'est écrit par le seed que s'il est vide (une liste choisie par l'opérateur n'est jamais écrasée).
- La CSP n'autorise les images que de `self`, `data:`, Cloudinary et Unsplash ; les images de remplacement sont locales (`/image-indisponible.svg`), favicon `/logo.jpg`.
- `verifierConfig` affiche aussi `NODE_ENV`, `TACHES_ACTIVES` et `COMMANDE_EXPIRATION_HEURES` (non secrets).
- Le build Render utilise `npm ci --include=dev` (NODE_ENV=production ignorerait vite et prisma).
- L'arrêt propre sur signal n'est pas vérifiable sous Windows : couvert par le test de `arreter()`, à confirmer dans les journaux Render lors d'un redéploiement.

Points laissés en l'état :
- Une démo interrompue par l'arrêt brutal du processus (et non par une erreur) reste suspendue et invisible ; le DELETE SQL du guide la nettoie avant de relancer le seed.
- La limite `/b` compte aussi les requêtes `/b/x.ext` qui répondent 404 (sans effet pratique).
