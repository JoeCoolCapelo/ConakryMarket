# Alertes de sécurité (email + WhatsApp) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prévenir le titulaire d'un compte (email) et l'admin de la plateforme (email + WhatsApp) des événements de sécurité.

**Architecture:** Un journal `echecs_connexion` alimenté par la connexion et le 2FA, un service `securite.service.js` (zone auth, prismaAdmin autorisé) qui décide des alertes et les met dans la file `notifications` existante. Les appareils connus sont des empreintes sha256 d'un identifiant envoyé par le site (`X-Appareil`). WhatsApp = canal `whatsapp` de la même file, envoyé par un adaptateur CallMeBot.

**Tech Stack:** Express, Prisma 6 / PostgreSQL, Jest + supertest ; React 18 + Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-alertes-securite-design.md`

## Global Constraints

- Les alertes ne bloquent jamais une connexion : toute erreur d'alerte est attrapée et journalisée (`console.error`), jamais propagée.
- Aucune IP, aucun email en clair, aucun identifiant d'appareil en clair en base (empreintes sha256 seulement).
- Message WhatsApp sans donnée personnelle ; l'URL CallMeBot (contient la clé) n'est jamais journalisée.
- Seuils : 5 échecs de mot de passe / 1 h / compte (1 email par compte et par jour) ; ≥ 20 échecs / 10 min plateforme (1 alerte par heure) ; compte admin visé : 1 alerte par heure.
- `appareils_connus` : 10 au plus, les plus anciens sortent ; compte sans appareil connu → enregistrement sans alerte.
- Dates affichées en `Africa/Conakry`.
- Jamais `prisma migrate reset` ; migration appliquée à la base locale seulement ; arrêter l'aperçu avant `prisma generate`.
- Un commit par tâche, message terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- Connexion sans en-tête `X-Appareil` (ancien site en cache, curl) : connexion OK, alerte « nouvel appareil » envoyée si le compte a déjà des appareils, rien d'enregistré. → test Task 2.
- En-tête `X-Appareil` trop long ou forgé (> 100 caractères) : ignoré comme absent, pas d'erreur 500. → test Task 2.
- Échec sur un email inconnu : compte dans l'attaque en masse, aucune alerte au titulaire, aucune fuite. → test Task 1.
- Clé CallMeBot absente : aucune ligne WhatsApp en file, les emails partent. → test Task 3.
- Panne de la file d'alertes pendant une connexion : la connexion réussit quand même. → test Task 1.

---

### Task 1: Journal des échecs, alertes « mots de passe répétés », « admin visé », « attaque en masse »

**Files:**
- Modify: `prisma/schema.prisma` ; Create: `prisma/migrations/20261217190000_alertes_securite/migration.sql`
- Create: `src/modules/auth/securite.service.js`
- Modify: `src/modules/auth/auth.service.js` (connecter), `src/modules/auth/deuxFacteurs.service.js` (échecs de code)
- Modify: `src/modules/notifications/evenements.js`, `modeles.js`
- Modify: `src/jobs/notifications/envoi.js` (purge des échecs > 30 j avec `purgerNotifications`)
- Test: `tests/modules/auth.alertesSecurite.test.js`

**Interfaces:**
- Produces: modèle `EchecConnexion` (table `echecs_connexion` : `id uuid`, `utilisateur_id uuid?` FK cascade, `type String` (`mot_de_passe`|`code_2fa`), `cree_le timestamptz default now()`, index `cree_le` et `(utilisateur_id, cree_le)`).
- Produces: `securite.noterEchec({ utilisateur, type, maintenant = new Date() })` — `utilisateur` = `{ id, nom, role } | null`. Écrit l'échec puis évalue les règles ; ne lève jamais.
- Produces: `evenements.echecsRepetes(db, { utilisateur_id, nom, jour })`, `evenements.adminVise(db, { type, heure })`, `evenements.attaqueMasse(db, { echecs, comptes, heure })` ; clés `auth.echecs_repetes:<id>:<AAAA-MM-JJ>`, `securite.admin_vise:<AAAA-MM-JJTHH>`, `securite.attaque_masse:<AAAA-MM-JJTHH>` ; les deux dernières vers `{ role: 'admin' }`.

- [ ] **Step 1: Tests** (`tests/modules/auth.alertesSecurite.test.js`)
  - `5 mauvais mots de passe en 1 h → 1 notification auth.echecs_repetes au titulaire ; 10 → toujours 1`
  - `4 échecs → aucune ; 5 échecs mais le 1er il y a 2 h → aucune`
  - `email inconnu → ligne echecs_connexion avec utilisateur_id null, aucune notification auth.echecs_repetes`
  - `mauvais mot de passe sur un admin → 1 notification securite.admin_vise (destinataire_role admin) ; 2e échec dans l'heure → toujours 1`
  - `mauvais code 2FA (POST /2fa/verifier) → securite.admin_vise + ligne type code_2fa`
  - `20 échecs (emails variés) en 10 min → 1 securite.attaque_masse dont le contenu cite 20 échecs ; 19 → aucune`
  - `si evenements.echecsRepetes lève, POST /connexion répond toujours 401 IDENTIFIANTS_INVALIDES (et la bonne connexion 200)` (jest.spyOn)
- [ ] **Step 2:** `npx jest tests/modules/auth.alertesSecurite.test.js` → FAIL.
- [ ] **Step 3:** Schéma + migration ; `prisma generate` ; `migrate deploy` (base locale).
- [ ] **Step 4:** `securite.service.js` + appels dans `connecter` (avant de lever `erreurIdentifiants`) et dans `deuxFacteurs` (`activer`/`verifier` sur code invalide) ; modèles d'emails (bouton « Sécuriser mon compte » → `/mot-de-passe-oublie` pour le titulaire) ; purge 30 j.
- [ ] **Step 5:** test PASS puis `npm test` entier PASS.
- [ ] **Step 6:** Commit `feat(securite): journal des échecs et alertes d'attaque`.

### Task 2: Appareils connus, nouvel appareil, téléphone modifié (serveur + site)

**Files:**
- Modify: `prisma/schema.prisma` (+ migration `20261217191000_appareils_connus`) : `utilisateurs.appareils_connus String[] @default([])`
- Modify: `src/modules/auth/securite.service.js`, `auth.service.js` (`ouvrirSession`, `modifierProfil`), `auth.controller.js` (passer `req.get('X-Appareil')` et `req.get('User-Agent')`), `deuxFacteurs.service.js`
- Modify: `evenements.js`, `modeles.js`
- Modify (site): `src/services/api.js` (en-tête `X-Appareil` sur chaque requête, identifiant `crypto.randomUUID()` gardé en localStorage clé `cm_appareil`)
- Test: `tests/modules/auth.appareils.test.js`, `conakrymarket-frontend/src/test/appareil.test.js`

**Interfaces:**
- Consumes: `securite.service.js` (Task 1).
- Produces: `securite.verifierAppareil({ utilisateur, appareil, userAgent, maintenant })` — appelé à l'ouverture de toute session (vendeur après mot de passe, admin après 2FA) ; ne lève jamais.
- Produces: `securite.decrireAppareil(userAgent) → string` ex. `'Chrome sur Android'`, `'Safari sur iPhone'`, `'Firefox sur Windows'`, défaut `'Appareil inconnu'`.
- Produces: `evenements.nouvelAppareil(db, { utilisateur_id, nom, appareil, le })` (titulaire) ; pour un admin, aussi `evenements.adminNouvelAppareil(db, { appareil, le })` vers `role: 'admin'` ; `evenements.telephoneModifie(db, { utilisateur_id, nom, ancien, nouveau })`.
- Appareil valide : chaîne 1–100 caractères `[A-Za-z0-9-]` ; sinon traité comme absent.

- [ ] **Step 1: Tests serveur**
  - `premier appareil d'un compte sans appareils → enregistré, aucune alerte`
  - `même appareil ensuite → aucune alerte ; autre appareil → 1 auth.nouvel_appareil dont le contenu cite « Chrome sur Android »`
  - `sans en-tête, compte avec appareils → alerte, appareils_connus inchangé`
  - `en-tête de 101 caractères → traité comme absent, réponse 200`
  - `11e appareil → la liste garde 10 empreintes, la plus ancienne sort`
  - `admin : nouvel appareil après /2fa/verifier → auth.nouvel_appareil + securite.admin_nouvel_appareil`
  - `PATCH /moi téléphone changé → auth.telephone_modifie citant ancien et nouveau ; même numéro → rien`
  - `decrireAppareil` : 4 UA réels → libellés attendus.
- [ ] **Step 2: Test site** : `api` ajoute `X-Appareil`, identique entre deux requêtes, créé une seule fois.
- [ ] **Step 3:** FAIL, puis implémentation, puis `npm test` + `npx vitest run` PASS, `npm run build` OK.
- [ ] **Step 4:** Commit `feat(securite): alertes nouvel appareil et téléphone modifié`.

### Task 3: Canal WhatsApp (CallMeBot)

**Files:**
- Modify: `prisma/schema.prisma` (+ migration `20261217192000_canal_whatsapp`) : `notifications.canal String @default("email")`
- Modify: `src/core/config.js` : `callmebot: { telephone: CALLMEBOT_TELEPHONE || '', apiKey: CALLMEBOT_APIKEY || '' }` (les deux ou aucun, sinon erreur au démarrage)
- Modify: `src/modules/notifications/file.js` (`enfiler(..., canal = 'email')`), `evenements.js` (les 4 alertes admin enfilent aussi une ligne `whatsapp` si configuré, clé suffixée `:wa`), `modeles.js` (`texteWhatsapp`)
- Modify: `src/jobs/notifications/adaptateurs.js` (`creerAdaptateurCallMeBot({ telephone, apiKey })`), `envoi.js` (ligne `whatsapp` → adaptateur WhatsApp, sans résolution d'email)
- Modify: `.env.example`, `render.yaml` si présent (variables sans valeur)
- Test: `tests/jobs/envoiWhatsapp.test.js`

**Interfaces:**
- Produces: `creerAdaptateurCallMeBot({ telephone, apiKey, fetch = global.fetch }) → { envoyer({ texte }) }` ; GET `https://api.callmebot.com/whatsapp.php` avec `phone`, `text`, `apikey` encodés ; réponse non 2xx → `ErreurEnvoi` (réessai) ; erreur journalisée sans l'URL.

- [ ] **Step 1: Tests**
  - `CallMeBot configuré : attaque en masse → 1 ligne email + 1 ligne whatsapp`
  - `non configuré → 0 ligne whatsapp`
  - `envoi : ligne whatsapp → fetch appelé une fois, URL contenant phone/apikey/text encodés ; contenu sans « @ »`
  - `fetch 500 → ligne remise en attente (tentatives = 1) ; console.error n'a pas reçu la clé`
- [ ] **Step 2:** FAIL, implémentation, `npm test` PASS.
- [ ] **Step 3:** Commit `feat(securite): alertes WhatsApp de l'admin via CallMeBot`.

### Vérification finale

- [ ] Navigateur local : connexion vendeur depuis un 2e onglet après effacement de `cm_appareil` → notification `auth.nouvel_appareil` en base locale.
- [ ] Demander « Oui, pousse » ; après déploiement, vérifier la production en lecture seule.
- [ ] Rappeler à l'utilisateur la configuration CallMeBot sur Render.
