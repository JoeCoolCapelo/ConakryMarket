# Plan 6 — Notifications par email, mot de passe oublié et invalidation des sessions (backend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Envoyer par email (Brevo) les événements de la spec §6.5 bis : commandes, abonnements, blocage et mot de passe oublié. Une panne du fournisseur ne doit jamais bloquer une action. Le plan ajoute aussi la réinitialisation du mot de passe et l'invalidation des sessions après un changement de mot de passe.

**Architecture:**
- **File d'attente en base (outbox).** Chaque événement insère une ligne dans `notifications`, **dans la même transaction** que l'action qui le provoque : si l'action est annulée, aucun email ne part.
- **Envoi.** Un worker (tâche chaque minute) réserve des lignes par bail (`FOR UPDATE SKIP LOCKED`), les envoie par l'adaptateur configuré, puis réessaie 3 fois avec un délai croissant.
- **Destinataire résolu à l'envoi.** Il peut être une adresse (client), un utilisateur (commerçant, adresse lue à l'envoi) ou un rôle (tous les admins). Ainsi le code des boutiques, qui tourne sous `app_user`, n'a jamais besoin de lire `utilisateurs`.
- **Contenu calculé à l'insertion.** Il est fabriqué par des modèles purs, qui échappent tout le HTML.

**Tech Stack:** Express 4, Prisma 6 (JS), PostgreSQL 16, zod 3, `fetch` natif de Node (v26), Jest 30 + Supertest 7.

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md`, sections suivantes :
- §6.5 bis (événements, envoi asynchrone, 3 nouvelles tentatives, journal, mode développement sans clé) ;
- §6.4 (lien de suivi, email client facultatif) ;
- §7.2 (`notifications`, `reset_token_hash`, `reset_token_expire`) ;
- §7.5 (sécurité) et §7.7 (tâches).

**Base de code :** plans 1 à 5 livrés sur `refonte/multi-boutiques`. À lire avant de coder :
- les points d'accroche `// plan 6 :` (`grep -rn "plan 6" src`) ;
- `src/modules/vitrine/commande.service.js` (`creerCommande`) ;
- `src/modules/commandes/commande.service.js` (`changerStatut`) ;
- `src/jobs/{planificateur,statutsAbonnements,verrou,expirationCommandes}.js` ;
- `src/middlewares/{auth,gardeAbonnement}.js` ;
- `src/modules/auth/*` ;
- `src/core/{config,jwt,password,db/tenant}.js` ;
- la migration RLS `20261207123059_rls` ;
- les notes « plan 6 » à la fin des plans 2, 3, 4 et 5.

## Global Constraints

- **Contraintes des plans 1 à 5.** Elles restent en vigueur :
  - messages en français et format d'erreur commun ;
  - migrations SQL écrites à la main puis `migrate deploy`, jamais `prisma migrate reset` ni la variable de consentement IA de Prisma ;
  - allowlist `prismaAdmin` inchangée ;
  - commandes `npm` dans `conakrymarket-backend/`.
- **`src/modules/notifications/**` n'importe jamais `prismaAdmin`.** `enfiler` reçoit le client de la transaction en cours : `tx` de `withBoutique` ou de `prismaAdmin.$transaction`. Le worker et les adaptateurs vivent dans `src/jobs/**` et y ont accès.
- **Droits de `app_user` sur `notifications` :** `INSERT` seulement, sans `SELECT`, `UPDATE` ni `DELETE`. L'insertion se fait par un `INSERT … ON CONFLICT (cle_unicite) DO NOTHING` paramétré, **sans `RETURNING`**.
- **Destinataire.** Il prend exactement une des trois formes suivantes (contrainte `CHECK` en base) :
  - `{ email }` : le client ;
  - `{ utilisateur_id }` : un commerçant ou un admin, dont l'adresse est lue à l'envoi ;
  - `{ role: 'admin' }` : tous les utilisateurs `admin`, à raison d'un envoi par admin.
- **Idempotence.** Chaque événement porte une `cle_unicite`, et un second enfilement de la même clé ne fait rien.

  | Événement | `cle_unicite` |
  |---|---|
  | `commande.creee` | `commande.creee:<commande_id>:marchand` et `…:client` |
  | `commande.statut_change` | `commande.statut:<commande_id>:<statut>` |
  | `abonnement.paiement_soumis` | `abonnement.soumis:<abonnement_id>` |
  | `abonnement.valide` | `abonnement.valide:<abonnement_id>` |
  | `abonnement.refuse` | `abonnement.refuse:<abonnement_id>` |
  | `abonnement.alerte` | `abonnement.alerte:<boutique_id>:<échéance ISO>` |
  | `abonnement.suspendu` | `abonnement.suspendu:<boutique_id>:<échéance ISO>` |
  | `boutique.bloquee` | `boutique.bloquee:<boutique_id>:<bloquee_le ISO>` |
  | `boutique.debloquee` | `boutique.debloquee:<boutique_id>:<instant ISO>` |
  | `auth.mot_de_passe_oublie` | `null` (pas de déduplication) |

- **Envoi par le worker :**
  - Au plus **4 tentatives** : la première, puis 3 nouvelles tentatives, après 1 min, 5 min et 30 min.
  - Une erreur permanente (adresse invalide, réponse 4xx autre que 429, utilisateur introuvable ou sans adresse) passe directement en `echec`. Toute autre erreur (réseau, délai dépassé, 429, 5xx) est réessayée.
  - Le bail de réservation dure 5 min.
  - Sur une ligne `sensible = true` (mot de passe oublié), `contenu` et `contenu_html` sont remplacés par `'[contenu supprimé]'` dès qu'elle passe en `envoye` ou en `echec`.
- **Adaptateur.**
  - **Brevo**, si `BREVO_API_KEY` est défini : `POST https://api.brevo.com/v3/smtp/email`, en-tête `api-key`, délai de 10 s via `AbortController`, expéditeur `BREVO_EXPEDITEUR_EMAIL` / `BREVO_EXPEDITEUR_NOM` (par défaut « ConakryMarket »).
  - **Journal** sinon : il écrit l'email dans les logs (`console.info`), et ne fait rien quand `NODE_ENV=test`.
  - Les tests remplacent l'adaptateur via `definirAdaptateur(a)`.
  - `BREVO_EXPEDITEUR_EMAIL` est **obligatoire** quand `BREVO_API_KEY` est défini : la configuration lève une erreur au démarrage sinon.
- **Liens dans les emails.** Ils commencent par `config.frontendUrl` (`FRONTEND_URL`, sans `/` final ; par défaut `http://localhost:5173`).
  - Lien de suivi : `/b/<slug>/suivi/<jeton_suivi>`.
  - Lien de réinitialisation : `/reinitialiser-mot-de-passe/<jeton>`.
- **Sécurité des modèles :**
  - toute donnée variable est échappée en HTML (`& < > " '`) ;
  - le `sujet` est réduit à une seule ligne (retours à la ligne remplacés par des espaces) et à 200 caractères ;
  - les montants s'affichent en `150 000 GNF` (séparateur de milliers : espace insécable étroit U+202F).
- **Mot de passe oublié :**
  - **Réponse.** La réponse est **toujours** `200 { message: 'Si un compte existe pour cet email, un lien de réinitialisation vient d’être envoyé.' }`, que le compte existe ou non.
  - **Jeton.** C'est un jeton aléatoire de 32 octets en base64url. Seul son SHA-256 est stocké (`reset_token_hash`), avec `reset_token_expire` à maintenant + 1 h.
  - **Délai entre deux demandes.** Si un jeton a été émis il y a moins de 2 min, aucun nouveau jeton ni email n'est créé (même réponse 200).
  - **Usage unique.** La réinitialisation efface le hash par un `updateMany` gardé par ce hash.
  - **Mot de passe.** Le nouveau mot de passe suit les mêmes règles qu'à l'inscription.
  - **Limite de débit.** `creerLimiteurInscription()` s'applique aux deux routes.
- **Invalidation des sessions :**
  - **Colonne.** La nouvelle colonne `utilisateurs.mot_de_passe_modifie_le` est remplie par le changement de mot de passe (`POST /api/auth/mot-de-passe`) et par la réinitialisation.
  - **Contrôle par `protect`.** `protect` refuse (`401 NON_AUTHENTIFIE`) tout jeton dont `iat` est antérieur à `floor(mot_de_passe_modifie_le / 1000)`.
  - **Session courante.** Le changement de mot de passe renvoie un **nouveau jeton**, pour que la session en cours reste ouverte.

## Review Focus

1. **Brevo est en panne quand un client commande.** La commande répond 201 normalement. L'email est retenté 3 fois, puis passe en `echec` avec l'erreur journalisée ; l'admin le voit et peut le relancer. Tests dans les Tasks 2 et 3.
2. **La commande échoue pour rupture de stock.** La transaction est annulée et **aucune** notification n'existe. Test dans la Task 3.
3. **La garde d'abonnement et la tâche horaire voient en même temps une boutique passer en `alerte`.** Un seul email est enfilé, grâce à la transition gardée et à la `cle_unicite`. Test dans la Task 3.
4. **Quelqu'un demande un mot de passe oublié pour un email inconnu.** La réponse est identique, et rien n'est enfilé. Avec un vrai compte :
   - le lien marche une seule fois ;
   - l'ancien jeton JWT est refusé après la réinitialisation ;
   - le lien n'est plus lisible en base après l'envoi.
   
   Test dans la Task 4.
5. **Deux instances du worker tournent en même temps.** Chaque email part exactement une fois. Test dans la Task 2.
6. **Un client se nomme `<script>alert(1)</script>` et met un retour à la ligne dans son quartier.** Le HTML de l'email contient le texte échappé, et le sujet reste sur une seule ligne. Test dans la Task 1.

---

### Task 1: Schéma de la file d'attente, `enfiler` et modèles d'emails

**Files:**
- Create: `prisma/migrations/20261209150000_notifications/migration.sql`, `src/modules/notifications/{file,modeles,format}.js`, `tests/modules/notifications.modeles.test.js`, `tests/modules/notifications.file.test.js`
- Modify: `prisma/schema.prisma`, `tests/db/rls.test.js`, `tests/db/schema.test.js`

**Interfaces:**
- Produces: la migration, en SQL écrit à la main, avec le schéma Prisma aligné.
  - **`notifications`, colonne existante :** `destinataire` est renommée en `destinataire_email` et devient nullable.
  - **`notifications`, nouvelles colonnes :**
    - `destinataire_utilisateur_id uuid REFERENCES utilisateurs(id) ON DELETE CASCADE` ;
    - `destinataire_role text` ;
    - `cle_unicite text UNIQUE` ;
    - `contenu_html text NOT NULL DEFAULT ''` ;
    - `sensible boolean NOT NULL DEFAULT false` ;
    - `prochain_essai_le timestamptz NOT NULL DEFAULT now()` ;
    - `verrouille_jusqu_a timestamptz` ;
    - `envoye_le timestamptz`.
  - **`notifications`, contraintes :**
    - `CHECK (num_nonnulls(destinataire_email, destinataire_utilisateur_id, destinataire_role) = 1)` ;
    - `CHECK (destinataire_role IS NULL OR destinataire_role = 'admin')`.
  - **`notifications`, index et droits :**
    - index `(statut, prochain_essai_le)` ;
    - `GRANT INSERT ON notifications TO app_user`.
  - **`utilisateurs` :** `ADD COLUMN mot_de_passe_modifie_le timestamptz`.
- Produces: dans `format.js`, `echapperHtml(s)`, `ligneSujet(s)` et `formaterGnf(bigint | number) → '150 000 GNF'`.
- Produces: dans `modeles.js`, une fonction pure par type, qui renvoie `{ sujet, texte, html }`.
  - Les types : `commandeCreeeMarchand`, `commandeCreeeClient`, `commandeStatut`, `abonnementSoumis`, `abonnementValide`, `abonnementRefuse`, `abonnementAlerte`, `abonnementSuspendu`, `boutiqueBloquee`, `boutiqueDebloquee`, `motDePasseOublie`.
  - Les données d'entrée de chacun sont choisies par l'implémenteur et documentées en tête de fichier. Elles comprennent au moins le nom de la boutique, le numéro de commande, le total, les articles et le lien de suivi.
  - Contenu attendu de certains modèles :
    - **commande pour le client :** le lien de suivi ;
    - **refus d'abonnement :** `note_admin` comme motif ;
    - **validation d'abonnement après réactivation :** une phrase rappelant le délai de 72 h pour traiter les anciennes commandes ;
    - **mot de passe oublié :** la validité d'une heure.
- Produces: dans `file.js`, `enfiler(db, { type, destinataire, modele, cle = null, sensible = false })`.
  - `destinataire` vaut `{ email } | { utilisateur_id } | { role: 'admin' }`.
  - `modele` vaut `{ sujet, texte, html }`.
  - La fonction fait un seul `INSERT … ON CONFLICT (cle_unicite) DO NOTHING` paramétré via `db.$executeRaw`, sans `RETURNING`, et renvoie `void`.

- [ ] **Step 1: Tests qui échouent.**
  - **Format :**
    - `formaterGnf(150000n) === '150 000 GNF'` ;
    - `echapperHtml('<script>"x"&\'')` est entièrement échappé ;
    - `ligneSujet('a\r\nb')` vaut `'a b'`, et une entrée de 300 caractères ressort à 200.
  - **Modèles :** un client nommé `<script>alert(1)</script>` → le `html` contient `&lt;script&gt;` et jamais `<script>`. Le lien de suivi vaut exactement `http://localhost:5173/b/chez-fanta/suivi/<jeton>`.
  - **File :**
    - sous `withBoutique(A)`, `enfiler` insère une ligne, que l'on vérifie via `prismaAdmin` ;
    - un second `enfiler` avec la même clé laisse une seule ligne ;
    - deux `enfiler` avec `cle = null` donnent deux lignes.
  - **Droits et contraintes :** `app_user` ne peut pas faire `SELECT` ni `UPDATE` sur `notifications`, et la contrainte `CHECK` refuse une ligne qui a deux destinataires.
- [ ] **Step 2: Lancer** `npx jest tests/modules/notifications.modeles.test.js tests/modules/notifications.file.test.js tests/db -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Écrire la migration, appliquer `migrate deploy` puis `prisma generate`, et vérifier la dérive avec `migrate diff --exit-code` sur une base fantôme **dédiée**, créée puis supprimée (jamais la base de test).
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(notifications): file d'attente en base, modèles d'emails échappés et enfilement idempotent`.

### Task 2: Adaptateurs, worker d'envoi, planification et suivi par l'admin

**Files:**
- Create: `src/jobs/notifications/{adaptateurs,envoi}.js`, `src/modules/admin/notifications.{controller,service,validation}.js`, `tests/jobs/envoiNotifications.test.js`, `tests/modules/admin.notifications.test.js`
- Modify: `src/core/config.js`, `src/jobs/planificateur.js`, `src/modules/admin/admin.routes.js`, `tests/core/config.test.js`, `tests/jobs/planificateur.test.js`, `.env.example`

**Interfaces:**
- Produces: `config.frontendUrl` et `config.brevo = { apiKey, expediteurEmail, expediteurNom }`, avec la règle de démarrage des Global Constraints.
- Produces: les fonctions de `adaptateurs.js`.
  - `adaptateurParDefaut()` renvoie Brevo ou le journal.
  - `definirAdaptateur(a | null)` remplace l'adaptateur (pour les tests) ; `null` remet l'adaptateur par défaut.
  - Un adaptateur expose `envoyer({ a, sujet, texte, html }): Promise<void>`. En cas d'échec, il lève `ErreurEnvoi { permanente: boolean, message }`.
- Produces: les fonctions de `envoi.js`.
  - `envoyerNotifications({ taille = 50, maintenant = new Date() } = {}): Promise<{ envoyees, reessais, echecs }>`.
    1. Réservation en une transaction `prismaAdmin` : `SELECT id … WHERE statut = 'en_attente' AND prochain_essai_le <= maintenant AND (verrouille_jusqu_a IS NULL OR verrouille_jusqu_a < maintenant) ORDER BY prochain_essai_le LIMIT taille FOR UPDATE SKIP LOCKED`, puis `verrouille_jusqu_a = maintenant + 5 min`.
    2. Résolution des destinataires.
    3. Envoi **hors transaction**.
    4. Mise à jour de chaque ligne : `envoye` avec `envoye_le` ; ou `tentatives + 1`, `erreur` (500 caractères au plus) et `prochain_essai_le` selon la grille ; ou `echec`. Le bail est remis à `null`, et la purge des lignes sensibles s'applique.
    
    Pour `{ role: 'admin' }`, un envoi est fait par admin. La ligne est `envoye` si tous les envois réussissent ; sinon, elle est retentée en entier.
  - `purgerNotifications(maintenant)` supprime les lignes `envoye` de plus de 90 jours.
- Produces: dans le planificateur, un second minuteur de 60 s exécute `envoyerNotifications` (bail par lignes : aucun verrou global n'est nécessaire). Le passage horaire existant ajoute `executerSousVerrou('purge_notifications', purgerNotifications)`. La fonction d'arrêt arrête les deux minuteurs.
- Produces: les routes admin.
  - `GET /api/admin/notifications?statut=en_attente|envoye|echec&type&page&par_page` renvoie `{ notifications: [ { id, type, destinataire, sujet, statut, tentatives, erreur, cree_le, envoye_le } ], total, page, par_page }`, triées par `cree_le` décroissant. `destinataire` est l'adresse ou le rôle ; le contenu n'est jamais renvoyé.
  - `POST /api/admin/notifications/:id/renvoyer` remet une ligne en `echec` à `en_attente`, avec `tentatives = 0` et `prochain_essai_le = now()`. Sinon, la réponse est `409 NOTIFICATION_NON_RENVOYABLE`. Une ligne sensible n'est jamais renvoyable : son contenu a été supprimé.

- [ ] **Step 1: Tests qui échouent.** Ils utilisent un adaptateur factice qui enregistre les appels.
  - **Envoi :**
    - 2 lignes `en_attente` → `envoye` ;
    - un rôle `admin` avec 2 admins → 2 appels ;
    - un utilisateur dont l'adresse a changé après l'enfilement reçoit à la nouvelle adresse.
  - **Panne** (Review Focus 1) :
    - un adaptateur qui lève une erreur temporaire → `tentatives` 1 et `prochain_essai_le` à +1 min ;
    - après les passages à +1, +6 et +36 min (via `maintenant`), la ligne est en `echec` avec 4 tentatives ;
    - une erreur permanente passe directement en `echec`.
  - **Bail :** une ligne réservée (`verrouille_jusqu_a` dans le futur) n'est pas reprise.
  - **Deux workers simultanés** (Review Focus 5) : `Promise.all` de deux `envoyerNotifications` sur 20 lignes, avec un adaptateur lent → exactement 20 appels, sans doublon.
  - **Ligne sensible :** après envoi, `contenu` vaut `'[contenu supprimé]'`.
  - **Purge :** une ligne `envoye` de 91 jours est supprimée ; une ligne de 89 jours reste.
  - **Configuration :** `BREVO_API_KEY` sans `BREVO_EXPEDITEUR_EMAIL` → le chargement lève une erreur.
  - **Brevo :** avec `fetch` simulé (`jest.spyOn(global, 'fetch')`), le corps envoyé contient `sender`, `to`, `subject`, `htmlContent` et `textContent`, avec l'en-tête `api-key`. Une réponse 400 donne une erreur permanente ; 429 et 503 donnent une erreur temporaire.
  - **Admin :**
    - la liste filtrée par `echec` ;
    - `renvoyer` → `en_attente` ;
    - `renvoyer` une ligne `envoye` → 409 ;
    - jeton marchand → 403.
  - **Planificateur :** le minuteur de 60 s appelle `envoyerNotifications`, et l'arrêt coupe les deux minuteurs.
- [ ] **Step 2: Lancer** `npx jest tests/jobs tests/modules/admin.notifications.test.js tests/core/config.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(notifications): envoi Brevo avec nouvelles tentatives, bail de réservation, purge et suivi admin`.

### Task 3: Brancher les événements commandes, abonnements et boutiques

**Files:**
- Create: `src/modules/notifications/evenements.js`, `tests/modules/notifications.evenements.test.js`
- Modify: `src/modules/vitrine/commande.service.js`, `src/modules/commandes/commande.service.js`, `src/modules/abonnements/abonnement.service.js`, `src/modules/admin/{abonnements,boutiques}.service.js`, `src/jobs/statutsAbonnements.js`, `src/middlewares/gardeAbonnement.js` (si nécessaire)

**Interfaces:**
- Consumes: `enfiler`, `modeles` (Task 1).
- Produces: dans `evenements.js`, une fonction par événement, qui prend `(db, données)` et appelle `enfiler` avec le bon destinataire, le bon modèle et la bonne clé.
  - **`commandeCreee`** : enfile pour le commerçant (`utilisateur_id` du propriétaire) et, s'il y a un `client_email`, pour le client.
  - **`commandeStatutChange`** : enfile pour le client s'il a un email, pour les statuts `confirmee`, `payee`, `livree` et `annulee` (y compris l'expiration automatique, `par = 'systeme'`).
  - **`abonnementSoumis`** : enfile pour le rôle `admin`.
  - **`abonnementValide`** et **`abonnementRefuse`** : enfilent pour le commerçant.
  - **`transitionAbonnement`** : enfile `abonnement.alerte` si `vers = 'alerte'`, `abonnement.suspendu` si `vers = 'suspendue'`, et rien pour les autres transitions.
  - **`boutiqueBloquee`** et **`boutiqueDebloquee`** : enfilent pour le commerçant, avec le motif dans le cas du blocage.
- Produces: chaque point d'accroche `// plan 6 :` est remplacé par un appel **dans la transaction de l'action**.
  - **Création de commande :** `tx` de `withBoutique` dans `creerCommande`.
  - **Changement de statut :** `tx` de `changerStatut`.
  - **Demande de paiement :** `tx` de la demande.
  - **Validation et refus :** `tx` admin.
  - **Blocage et déblocage :** ces opérations passent dans une transaction `prismaAdmin` (mise à jour puis enfilement).
  - **`appliquerTransition`** : elle devient une transaction (`updateMany` gardé, puis `transitionAbonnement` seulement si une ligne a été touchée). Sa signature et sa valeur de retour ne changent pas.
- Données nécessaires : le slug, le nom de la boutique et `proprietaire_id` sont déjà dans `req.boutique`, la boutique résolue. Aucune lecture de `utilisateurs` n'est faite sous `app_user`.

- [ ] **Step 1: Tests qui échouent.** Ils lisent la table `notifications` via `prismaAdmin`.
  - **Commande créée** (vitrine, avec email client) → 2 lignes (commerçant et client), et le lien de suivi est dans le HTML du client. Sans email client, il n'y a qu'une ligne.
  - **Rupture de stock** (Review Focus 2) → la commande échoue en 409 et `notifications` reste vide.
  - **Changements de statut :**
    - `confirmee` puis `livree` → 2 lignes pour le client ;
    - un client sans email → aucune ligne ;
    - expiration automatique (`expirerCommandes`) → une ligne `annulee` pour le client.
  - **Abonnement :**
    - une demande de paiement → une ligne au rôle `admin` ;
    - validation → une ligne pour le commerçant ; après une réactivation, le texte mentionne les 72 h ;
    - refus → une ligne qui contient `note_admin`.
  - **Transition en `alerte` simultanée** (Review Focus 3) : `Promise.all` de `appliquerTransition` (garde) et de `recalculerStatuts` (tâche) → une seule ligne `abonnement.alerte`. `recalculerStatuts` appelé deux fois n'ajoute rien.
  - **Blocage, puis second blocage** → une seule ligne `boutique.bloquee` (même `bloquee_le`). Déblocage → une ligne.
  - **Résilience** (Review Focus 1) : avec un adaptateur qui échoue toujours, `POST` d'une commande → 201 (l'envoi n'est jamais fait dans la requête).
- [ ] **Step 2: Lancer** `npx jest tests/modules/notifications.evenements.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Vérifier ensuite qu'aucun `// plan 6 :` ne subsiste avec `grep -rn "plan 6" src`.
- [ ] **Step 4: Lancer** les mêmes tests, puis `tests/modules/vitrine.commande.test.js`, `tests/modules/marchand.commandes.test.js`, `tests/modules/admin.*.test.js`, `tests/jobs` et `tests/parcours`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(notifications): emails des commandes, des abonnements et du blocage, enfilés dans la transaction de l'action`.

### Task 4: Mot de passe oublié, réinitialisation et invalidation des sessions

**Files:**
- Create: `tests/modules/auth.reinitialisation.test.js`
- Modify: `src/modules/auth/{auth.routes,auth.controller,auth.service,auth.validation}.js`, `src/middlewares/auth.js`, `src/core/jwt.js` (si nécessaire pour lire `iat`), `tests/modules/auth.test.js`

**Interfaces:**
- Produces: `POST /api/auth/mot-de-passe-oublie`.
  - Elle reçoit `{ email }` (rogné, en minuscules) et applique les règles des Global Constraints.
  - L'enfilement `motDePasseOublie` est `sensible: true`, avec `{ utilisateur_id }`. Il se fait dans la même transaction que l'écriture du hash.
- Produces: `POST /api/auth/reinitialiser-mot-de-passe`.
  - Elle reçoit `{ jeton, mot_de_passe }` et renvoie `200 { message: 'Mot de passe modifié. Vous pouvez vous connecter.' }`.
  - Un jeton inconnu, expiré ou déjà utilisé répond `400 JETON_INVALIDE`.
  - En cas de succès, elle écrit le nouveau hash, `reset_token_hash = null`, `reset_token_expire = null` et `mot_de_passe_modifie_le = now()`.
- Produces: `POST /api/auth/mot-de-passe` (existante). Elle écrit aussi `mot_de_passe_modifie_le` et renvoie désormais `{ message, token }`, avec un nouveau jeton.
- Produces: `protect` (via `trouverUtilisateurActif`, qui lit aussi `mot_de_passe_modifie_le`) applique la règle d'invalidation des Global Constraints.

- [ ] **Step 1: Tests qui échouent.**
  - **Email inconnu :** 200 avec le message générique, et aucune ligne dans `notifications`.
  - **Email existant**, écrit en majuscules dans la requête :
    - 200 avec le même message ;
    - une ligne `sensible` dans `notifications` ;
    - `reset_token_hash` différent du jeton en clair.
  - **Second appel 30 s plus tard** → aucune nouvelle ligne.
  - **Réinitialisation**, avec le jeton extrait du HTML de la ligne enfilée :
    - 200, puis une connexion avec le nouveau mot de passe → 200 ;
    - le même jeton une seconde fois → 400 `JETON_INVALIDE` ;
    - un jeton expiré (`reset_token_expire` mis dans le passé) → 400.
  - **Invalidation des sessions** (Review Focus 4) :
    - un JWT émis avant la réinitialisation → `GET /api/auth/moi` répond 401 ;
    - un JWT émis après → 200 ;
    - `POST /api/auth/mot-de-passe` → le nouveau `token` renvoyé fonctionne et l'ancien répond 401.
    
    Pour éviter l'égalité à la seconde, les tests posent `mot_de_passe_modifie_le` ou `iat` explicitement plutôt que d'attendre.
  - **Contenu supprimé :** après `envoyerNotifications()` avec un adaptateur factice, le lien n'est plus présent dans la ligne.
  - **Limite de débit :** au-delà de la limite d'inscription, la réponse est 429.
- [ ] **Step 2: Lancer** `npx jest tests/modules/auth.reinitialisation.test.js tests/modules/auth.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test`, la suite complète. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(auth): mot de passe oublié par email, réinitialisation à usage unique et invalidation des sessions`.

---

## Fin du plan 6 — résultat attendu

- **Événements couverts :** tous ceux de la spec §6.5 bis, plus le blocage et le déblocage, produisent un email.
- **Fiabilité :** l'email est enfilé dans la même transaction que l'action et envoyé par un worker avec 3 nouvelles tentatives. Une panne de Brevo ne bloque rien, et l'admin voit les échecs et peut les relancer.
- **Mode développement :** sans clé Brevo, les emails s'écrivent dans les logs.
- **Mot de passe oublié :** il fonctionne pour les commerçants et les admins.
- **Sessions :** un changement de mot de passe coupe les anciennes.
- **Tests :** `npm test` passe en entier.

## Notes pour les plans suivants

- **Plan 7 (frontend) :**
  - routes `/b/:slug/suivi/:jeton` et `/reinitialiser-mot-de-passe/:jeton`, plus un lien « Mot de passe oublié » sur la connexion ;
  - après un changement de mot de passe, enregistrer le nouveau `token` ;
  - un écran admin « Emails en échec » avec un bouton « Renvoyer » ;
  - le champ email du client est facultatif au checkout : expliquer qu'il sert au suivi par email.
- **Plan 8 (déploiement) :**
  - variables `BREVO_API_KEY`, `BREVO_EXPEDITEUR_EMAIL` (adresse vérifiée chez Brevo), `BREVO_EXPEDITEUR_NOM` et `FRONTEND_URL` ;
  - SPF et DKIM du domaine expéditeur à configurer chez Brevo.

## Ajouts après la relecture finale du plan 6

**Écarts au texte du plan :**
- **Enfilement :** `ON CONFLICT DO NOTHING` **sans cible**. Avec une cible, PostgreSQL exigerait le droit `SELECT` sur la colonne, et `app_user` n'a que `INSERT`. `cle_unicite` est la seule contrainte unique hors clé primaire. *Si une autre contrainte unique est ajoutée un jour sur `notifications`, ses conflits seront aussi ignorés en silence.*
- **Liens commerçant :** ils pointent vers `/dashboard/commandes` et `/dashboard/abonnement`. Les statuts sont affichés en français (confirmée, payée, livrée, annulée).
- **Réservation des emails :** elle se fait en une seule requête atomique (`UPDATE … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED)`). La livraison est **au moins une fois** : un envoi qui dépasse le bail de 5 min peut partir deux fois, ce qui est rare.
- **Journal sans Brevo :**
  - en développement, il écrit le contenu des emails ;
  - ailleurs, il n'écrit que le type, le destinataire et le sujet ;
  - hors développement et test, un avertissement unique signale que les emails ne partent pas.
- **`FRONTEND_URL` :** elle est **obligatoire en production** et doit commencer par `http://` ou `https://`. Sans elle, le serveur refuse de démarrer.
- **Erreurs Brevo :** 401 et 403 sont réessayées, pour pouvoir corriger une clé sans perdre les emails. Les autres 4xx (hors 429) restent définitives.
- **Déblocage :** un seul email par épisode de blocage. La clé utilise l'ancien `bloquee_le`, et un déblocage sans effet n'envoie rien.
- **Changement de mot de passe connecté :** il annule aussi un lien de réinitialisation en cours.

**À reprendre plus tard :**
- **Plan 7 :**
  - routes `/b/:slug/suivi/:jeton` et `/reinitialiser-mot-de-passe/:jeton` ;
  - liens dashboard `/dashboard/commandes` et `/dashboard/abonnement`, admin `/admin/abonnements` ;
  - enregistrer le nouveau `token` après un changement de mot de passe ;
  - écran admin « Emails en échec ».
- **Plan 8 :**
  - variables `FRONTEND_URL`, `BREVO_API_KEY`, `BREVO_EXPEDITEUR_EMAIL` et `BREVO_EXPEDITEUR_NOM` ;
  - SPF et DKIM chez Brevo ;
  - envisager une limite horaire de demandes de mot de passe oublié par compte (seul un délai de 2 min existe).
