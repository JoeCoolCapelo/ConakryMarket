# Plan 4 — Abonnements, validation des paiements et coupure d'accès (backend) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre au commerçant de payer son abonnement par Orange Money (demande `en_attente` avec la référence de la transaction), puis à l'admin de valider ou refuser la demande, avec les règles de période de la spec. Le plan ajoute le recalcul horaire des statuts de boutique (`essai | active | alerte | suspendue`). La coupure d'accès d'une boutique impayée est vérifiée de bout en bout.

**Architecture:**
- **Données de la demande.** La table `abonnements` devient une table de boutique sous RLS. Le commerçant la lit et y insère ses demandes via `withBoutique`.
- **Validation par l'admin.** Elle se fait dans `src/modules/admin/` (déjà dans l'allowlist `prismaAdmin`). Elle modifie la boutique, avec des colonnes que `app_user` ne peut pas écrire.
- **Calculs de période.** Ce sont des fonctions pures dans `src/modules/abonnements/periode.js`.
- **Routes du commerçant.** `/api/marchand/abonnement` est monté **avant** `gardeAbonnement`, pour rester accessible quand la boutique est suspendue.
- **Tâches horaires.** Elles passent sous un verrou de tâche (table de bail), sûr même avec plusieurs instances.

Le reste de l'admin (statistiques, liste des boutiques, blocage, formules, réglages) relève du plan 5. Les emails relèvent du plan 6 : ce plan laisse des points d'accroche commentés.

**Tech Stack:** Express 4, Prisma 6 (JS), PostgreSQL 16 (RLS), zod 3, Jest 30 + Supertest 7.

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md`, sections suivantes :
- §6.5 en entier : formules, paiement, cycle de vie, renouvellement, changement de formule, coupure immédiate, limites ;
- §6.4 : expiration à 72 h ;
- §7.1, §7.2 (`abonnements`), §7.3, §7.7 et §7.9 (cycle de vie, verrouillage serveur).

**Base de code :** plans 1 à 3 livrés sur la branche `refonte/multi-boutiques`. À lire avant de coder :
- `src/middlewares/{gardeAbonnement,gardeVitrine,resolveBoutique,auth}.js` ;
- `src/modules/boutiques/statut.js` (`calculerStatut`, `estDisponible`) ;
- `src/modules/reglages/reglages.service.js` (`lireReglage`) ;
- `src/modules/marchand/marchand.routes.js` ;
- `src/jobs/{planificateur,expirationCommandes}.js` ;
- `src/core/{http,validation,errors}.js`, `prisma/schema.prisma` et la migration `20261207123059_rls` (style des politiques) ;
- `tests/helpers/{db,factories}.js` ;
- les « Notes pour les plans suivants » à la fin des plans 1, 2 et 3.

## Global Constraints

- Toutes les contraintes globales des plans 1 à 3 restent en vigueur :
  - messages d'API en français, GNF en `BigInt`, format d'erreur `{ status, code, message, details? }`, `400 VALIDATION` avec `erreurs[]` ;
  - aucun `boutique_id` lu depuis le corps, la query ou les paramètres ;
  - règles de `withBoutique` ;
  - jamais `prisma migrate reset` ni la variable de consentement IA de Prisma ;
  - commandes `npm` dans `conakrymarket-backend/`.
- **Allowlist `prismaAdmin`.** Elle ne change pas. `src/modules/abonnements/**` n'importe pas `prismaAdmin` : il passe par `withBoutique`, ou par `lireReglage` qui vit dans le module `reglages`. L'admin et les tâches restent dans `src/modules/admin/**` et `src/jobs/**`.
- **Montant.** Il est calculé par le serveur au moment de la demande : `formule.prix_mensuel` pour `mensuel`, `formule.prix_annuel` pour `annuel`. Il n'est jamais lu depuis le corps. `mode_paiement` vaut toujours `'orange_money'`.
- **Une seule demande `en_attente` par boutique.** C'est garanti par un index unique partiel en base. Toute nouvelle demande pendant ce temps répond `409 DEMANDE_EN_ATTENTE`.
- **Période à la validation.** `maintenant` est l'instant de la validation.
  - Si la boutique change de formule (`demande.formule_id !== boutique.formule_id`), ou si son statut calculé est `suspendue` : `date_debut = maintenant`.
  - Si elle est en `essai` sur la même formule : `date_debut = max(boutique.date_fin_essai, maintenant)`. Les jours d'essai restants ne sont pas perdus.
  - Sinon, c'est un renouvellement d'une boutique `active` ou `alerte` sur la même formule : `date_debut = max(boutique.date_fin_abonnement, maintenant)`.
  - `date_fin = ajouterDuree(date_debut, duree)`.
- **Durées.** `mensuel` = +1 mois calendaire et `annuel` = +12 mois, calculés en UTC. Le jour est ramené au dernier jour du mois s'il n'existe pas : 31 janvier + 1 mois = 28 ou 29 février ; 29 février 2028 + 12 mois = 28 février 2029.
- **Effet de la validation sur la boutique**, dans la même transaction :
  - `formule_id = demande.formule_id` et `date_fin_abonnement = date_fin` ;
  - `statut` est recalculé par `calculerStatut` avec le seuil `seuil_alerte_jours` ;
  - si le statut calculé **avant** validation était `suspendue`, alors `reactivee_le = maintenant`.
- **Expiration à 72 h.** Une commande `nouvelle` n'expire que si `cree_le` et `boutique.reactivee_le` (quand il est présent) sont tous deux plus vieux que le délai. Le commerçant qui vient de payer dispose donc de 72 h pour traiter ses anciennes commandes.
- **Accès selon le statut de la boutique :**

  | Statut | Routes `/api/marchand/abonnement` | Autres routes `/api/marchand` | Vitrine | Suivi client |
  |---|---|---|---|---|
  | `suspendue` | accessibles | `403 BOUTIQUE_SUSPENDUE` (plan 1) | indisponible | lisible en lecture seule |
  | `bloquee_par_admin` | `403 BOUTIQUE_BLOQUEE` | `403 BOUTIQUE_BLOQUEE` | indisponible | lisible en lecture seule |

- **Traitement d'une demande.** Les routes admin utilisent `protect` puis `authorize('admin')`. Valider ou refuser une demande qui n'est plus `en_attente` répond `409 DEMANDE_DEJA_TRAITEE`. Le passage d'`en_attente` à `valide` ou `refuse` se fait par `updateMany where statut = 'en_attente'`.
- **Verrou de tâche.** Il remplace le `pg_try_advisory_lock` de la spec §7.7. Un verrou de session ne survit pas au pooler en mode transaction, et un verrou de transaction occuperait une connexion pendant toute la tâche. Le but reste le même : une seule instance exécute la tâche à la fois. Il repose sur la table `verrous_taches(nom text PK, expire_le timestamptz)`.
  - On l'acquiert par un `INSERT … ON CONFLICT (nom) DO UPDATE SET expire_le = EXCLUDED.expire_le WHERE verrous_taches.expire_le < now() RETURNING nom`, avec un bail de 15 min.
  - On le libère en remettant `expire_le` à `now()`.
  - Aucune connexion n'est gardée ouverte pendant la tâche, ce qui le rend compatible avec le pooler Supabase en mode transaction.

## Review Focus

1. **L'admin double-clique sur « Valider ».** Les deux requêtes sont simultanées : une seule réussit (200), l'autre reçoit 409 `DEMANDE_DEJA_TRAITEE`, et `date_fin_abonnement` n'est prolongée qu'une fois. Test dans la Task 3.
2. **Renouvellement anticipé.** Une boutique `alerte`, à qui il reste 5 jours, renouvelle en `mensuel` sur la même formule : sa nouvelle échéance vaut l'ancienne + 1 mois, les 5 jours ne sont pas perdus. Une boutique suspendue depuis 10 jours repart de la date de validation. Tests dans les Tasks 1 et 3.
3. **Passage à une formule inférieure** (Pro illimité vers Starter à 30 produits, avec 35 produits). La période repart de la validation, les 35 produits existent toujours, et la vitrine en montre 30 (les plus anciens). Test dans la Task 5.
4. **Le commerçant clique deux fois sur « J'ai payé »**, ou envoie deux demandes en parallèle. Une seule ligne `en_attente` est créée, l'autre requête reçoit 409 `DEMANDE_EN_ATTENTE`. Test dans la Task 2.
5. **Retour d'une boutique suspendue qui avait des commandes `nouvelle` de 5 jours.** Juste après la validation, la tâche d'expiration ne les annule pas. 73 h après la réactivation, elle les annule. Test dans la Task 4.

---

### Task 1: Schéma (RLS des abonnements, demande unique, réactivation, verrous) et calcul des périodes

**Files:**
- Create: `prisma/migrations/20261209090000_abonnements_rls/migration.sql`, `src/modules/abonnements/periode.js`, `tests/modules/periode.test.js`
- Modify: `prisma/schema.prisma`, `tests/db/rls.test.js`, `tests/db/schema.test.js`, `tests/helpers/db.js` (ajout de `verrous_taches` au TRUNCATE), `tests/helpers/factories.js`

**Interfaces:**
- Produces: la migration (SQL écrit à la main, schéma Prisma aligné). Elle contient :
  - `ALTER TABLE abonnements ENABLE ROW LEVEL SECURITY` avec la politique `tenant_isolation` (même forme que `moyens_paiement`) et `GRANT SELECT, INSERT ON abonnements TO app_user` ;
  - `CREATE UNIQUE INDEX abonnements_une_demande_en_attente ON abonnements (boutique_id) WHERE statut = 'en_attente'` ;
  - `ALTER TABLE boutiques ADD COLUMN reactivee_le timestamptz`, sans GRANT pour `app_user`. Prisma : `reactivee_le DateTime? @db.Timestamptz(6)` ;
  - `CREATE TABLE verrous_taches (nom text PRIMARY KEY, expire_le timestamptz NOT NULL)`, sans droits pour `app_user`. Prisma : modèle `VerrouTache` avec `@@map("verrous_taches")`.
- Produces: dans `src/modules/abonnements/periode.js` (fonctions pures, sans base) :
  - `ajouterDuree(date: Date, duree: 'mensuel' | 'annuel'): Date`, avec les règles de durée des Global Constraints ;
  - `calculerPeriode({ boutique, demande, maintenant, seuilAlerteJours }): { date_debut: Date, date_fin: Date, etaitSuspendue: boolean }`. `boutique` est la ligne en base ; `demande` vaut `{ formule_id, duree }`. Les règles de période sont celles des Global Constraints, et `etaitSuspendue` vaut `calculerStatut(boutique, maintenant, seuil) === 'suspendue'`.
- Produces: les fabriques de test `creerAdmin(overrides?)` (un `creerMarchand` avec `role: 'admin'`) et `creerAbonnement(boutiqueId, overrides?)`, via `prismaAdmin`. Valeurs par défaut de `creerAbonnement` : formule de la boutique, `mensuel`, montant de la formule, `en_attente`, `orange_money`, référence `OM-<8 caractères aléatoires>`.

- [ ] **Step 1: Tests qui échouent.**
  - `ajouterDuree` :
    - `2027-01-31T10:00Z` + mensuel → `2027-02-28T10:00Z` ;
    - `2028-01-31` + mensuel → `2028-02-29` ;
    - `2028-02-29` + annuel → `2029-02-28` ;
    - `2027-03-15` + mensuel → `2027-04-15` ;
    - `2027-12-31` + mensuel → `2028-01-31`.
  - `calculerPeriode` :
    - boutique `active` (échéance dans 40 jours), même formule → `date_debut` = ancienne échéance ;
    - boutique `alerte` (5 jours restants) → `date_debut` = ancienne échéance ;
    - boutique suspendue (échéance il y a 10 jours) → `date_debut = maintenant` et `etaitSuspendue === true` ;
    - boutique en `essai` (8 jours restants), même formule → `date_debut` = fin de l'essai ;
    - boutique en `essai`, autre formule → `maintenant` ;
    - formule différente avec 40 jours restants → `maintenant`.
  - RLS, dans `tests/db/rls.test.js` :
    - sous `withBoutique(A)`, `abonnement.findMany` ne voit que A ;
    - un `create` avec `boutique_id` de B échoue ;
    - un `update` d'abonnement par `app_user` échoue (permission refusée) ;
    - une seconde demande `en_attente` pour A échoue (P2002), alors qu'une demande `en_attente` pour B passe ;
    - `app_user` ne peut ni lire ni écrire `verrous_taches`, ni modifier `boutiques.reactivee_le`.
- [ ] **Step 2: Lancer** `npx jest tests/modules/periode.test.js tests/db -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** Écrire la migration, appliquer `npx prisma migrate deploy` (le `globalSetup` des tests le fait aussi), mettre à jour le schéma et lancer `npx prisma generate`. Vérifier l'absence de dérive : `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <url d'une base vide du conteneur de test> --exit-code` doit sortir avec 0. On peut créer cette base temporaire avec `docker exec … createdb`.
- [ ] **Step 4: Lancer** les mêmes tests. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(abonnements): RLS des demandes, demande unique, réactivation, verrous de tâche et calcul des périodes`.

### Task 2: Abonnement côté commerçant et formules publiques

**Files:**
- Create: `src/modules/abonnements/{abonnement.routes,abonnement.controller,abonnement.service,abonnement.validation}.js`, `src/middlewares/refuserBoutiqueBloquee.js`, `src/modules/public/formules.routes.js`, `tests/modules/marchand.abonnement.test.js`, `tests/modules/public.formules.test.js`
- Modify: `src/modules/marchand/marchand.routes.js`, `src/app.js`

**Interfaces:**
- Produces: `refuserBoutiqueBloquee(req, res, next)`. Si `req.boutique.bloquee_par_admin`, la réponse est `403 BOUTIQUE_BLOQUEE`, avec le même message que `gardeAbonnement`.
- Produces: le montage dans `marchand.routes.js` :
  - `router.use(protect, authorize('marchand'), resolveBoutiqueFromUser)` ;
  - puis `router.use('/abonnement', refuserBoutiqueBloquee, creerRoutesAbonnement())` ;
  - puis `router.use(gardeAbonnement)` et les sous-routeurs existants, inchangés.
- Produces: les routes du commerçant.
  - `GET /api/marchand/abonnement` renvoie l'objet suivant. Le statut est calculé à la volée, sans écriture.
    ```
    {
      statut, date_fin_essai, date_fin_abonnement, jours_restants (entier ≥ 0, ou null),
      formule: { id, nom, max_produits } | null,
      demande_en_attente: { id, formule: { id, nom }, duree, montant, reference, cree_le } | null,
      historique: [ { id, formule_nom, duree, montant, statut, reference, date_debut, date_fin, note, cree_le } ],
      formules: [ { id, nom, prix_mensuel, prix_annuel, max_produits, retirer_mention } ],
      paiement: { numero_orange_money: string | null }
    }
    ```
    - `historique` : les 20 dernières demandes, de la plus récente à la plus ancienne.
    - `formules` : les formules actives, triées par `ordre`.
    - `paiement.numero_orange_money` : le réglage `numero_orange_money_plateforme`, ou `null` s'il est vide.
  - `POST /api/marchand/abonnement/demandes` reçoit `{ formule_id: uuid, duree: 'mensuel' | 'annuel', reference: chaîne rognée de 3 à 100 caractères, note?: 500 caractères maximum, nullable }` (strict) et renvoie 201 `{ demande }`.
    - Formule inactive ou inconnue → `400 FORMULE_INDISPONIBLE`.
    - Numéro Orange Money de la plateforme non configuré → `503 PAIEMENT_NON_CONFIGURE`.
    - Demande déjà `en_attente` (lue avant l'insertion, ou P2002 sur l'index partiel) → `409 DEMANDE_EN_ATTENTE`.
    - Point d'accroche à laisser en commentaire : `// plan 6 : notifier abonnement.paiement_soumis (admin)`.
- Produces: `GET /api/public/formules` (public, sans authentification) renvoie `{ formules }`, au même format que `GET /abonnement`, actives et triées par `ordre`. Ce routeur est monté sur `/api/public` dans `createApp`.

- [ ] **Step 1: Tests qui échouent.**
  - `GET` :
    - boutique en essai → `statut 'essai'`, `formule.nom 'Starter'`, `formules` triées Starter puis Pro, `demande_en_attente null` ;
    - une formule inactive n'est pas listée ;
    - les demandes de B n'apparaissent pas dans l'historique de A.
  - Boutique suspendue (essai expiré) :
    - `GET /abonnement` → 200 ;
    - `POST /demandes` → 201 ;
    - `GET /api/marchand/produits` → 403 `BOUTIQUE_SUSPENDUE`.
  - Boutique bloquée → `GET /abonnement` → 403 `BOUTIQUE_BLOQUEE`.
  - `POST` d'un mensuel Pro → `montant === 150000`, `statut 'en_attente'`, `mode_paiement 'orange_money'`. Un `montant: 1` dans le corps → 400 `VALIDATION` (strict).
  - Deux `POST` en `Promise.all` → statuts triés `[201, 409]`, une seule ligne en base.
  - Réglage `numero_orange_money_plateforme` vide → 503 `PAIEMENT_NON_CONFIGURE`. Les tests posent le réglage via `prismaAdmin` et appellent `viderCacheReglages()`.
  - `GET /api/public/formules` sans jeton → 200, avec 2 formules.
- [ ] **Step 2: Lancer** `npx jest tests/modules/marchand.abonnement.test.js tests/modules/public.formules.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests, puis `tests/modules/marchand.*.test.js`, car le montage a changé. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(abonnements): demande de paiement Orange Money et formules publiques`.

### Task 3: Validation et refus par l'admin

**Files:**
- Create: `src/modules/admin/{admin.routes,abonnements.controller,abonnements.service,abonnements.validation}.js`, `tests/modules/admin.abonnements.test.js`
- Modify: `src/app.js`

**Interfaces:**
- Consumes: `calculerPeriode` (Task 1), `calculerStatut`, `lireReglage('seuil_alerte_jours')`.
- Produces: `creerRoutesAdmin()` monté sur `/api/admin` avec `protect, authorize('admin')`. Le plan 5 y ajoutera ses routes.
- Produces: les routes admin.
  - `GET /api/admin/abonnements?statut=en_attente|valide|refuse&page&par_page` (statut par défaut : `en_attente`) renvoie `{ abonnements, total, page, par_page }`.
    - Chaque élément contient `{ id, boutique: { id, nom, slug }, formule: { id, nom }, duree, montant, reference, note, statut, date_debut, date_fin, cree_le, reference_deja_utilisee: boolean }`.
    - `reference_deja_utilisee` est vrai si une **autre** demande, `en_attente` ou `valide`, porte la même référence (comparaison sans casse ni espaces aux extrémités).
    - Tri : `cree_le` croissant pour `en_attente`, décroissant sinon.
  - `POST /api/admin/abonnements/:id/valider` reçoit `{ note?: 500 caractères maximum }` et renvoie `{ abonnement, boutique: { id, statut, formule_id, date_fin_abonnement } }`. Tout se passe dans une transaction `prismaAdmin` :
    1. `SELECT … FROM boutiques WHERE id = … FOR UPDATE` ;
    2. lecture de la demande (sinon `404 ABONNEMENT_INTROUVABLE`) ;
    3. `calculerPeriode` ;
    4. `updateMany({ where: { id, statut: 'en_attente' } })`, qui doit toucher une ligne (sinon `409 DEMANDE_DEJA_TRAITEE`) ;
    5. mise à jour de la boutique (Global Constraints) ;
    6. point d'accroche à laisser en commentaire : `// plan 6 : notifier abonnement.valide`.
    
    L'ordre des verrous est boutique puis demande, et le refus suit le même ordre.
  - `POST /api/admin/abonnements/:id/refuser` reçoit `{ note: 3 à 500 caractères, obligatoire }` et renvoie `{ abonnement }`. Il passe la demande à `refuse` avec `valide_par` et `note`, sans toucher à la boutique. Point d'accroche : `// plan 6 : notifier abonnement.refuse`.

- [ ] **Step 1: Tests qui échouent.**
  - Un jeton marchand → 403 `ACCES_INTERDIT`.
  - Liste par défaut : seulement les demandes `en_attente`, la plus ancienne d'abord, avec `boutique.slug`. Deux boutiques avec la référence `'om-123 '` et `'OM-123'` → `reference_deja_utilisee === true` pour les deux.
  - Valider la demande d'une boutique suspendue → boutique `active`, `date_fin_abonnement` dans 1 mois (à la minute près), `reactivee_le` rempli, `valide_par` égal à l'id de l'admin ; puis `GET /api/marchand/produits` → 200.
  - Valider le renouvellement d'une boutique `alerte` (5 jours restants, même formule) → la nouvelle échéance vaut l'ancienne + 1 mois.
  - Valider un changement de formule → `formule_id` changé, période qui repart de maintenant.
  - Deux `valider` en `Promise.all` → statuts triés `[200, 409]`, `date_fin_abonnement` prolongée une seule fois.
  - `refuser` sans `note` → 400. `refuser` → `refuse`, boutique inchangée ; une nouvelle demande devient alors possible (201).
  - `valider` après un refus → 409 `DEMANDE_DEJA_TRAITEE`. Id inconnu → 404.
- [ ] **Step 2: Lancer** `npx jest tests/modules/admin.abonnements.test.js -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** les mêmes tests, plus `tests/db/imports.test.js`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(admin): validation et refus des paiements d'abonnement`.

### Task 4: Tâches horaires (statuts, verrou, réactivation) et arrêt propre

**Files:**
- Create: `src/jobs/verrou.js`, `src/jobs/statutsAbonnements.js`, `tests/jobs/verrou.test.js`, `tests/jobs/statutsAbonnements.test.js`
- Modify: `src/jobs/expirationCommandes.js`, `src/jobs/planificateur.js`, `server.js`, `tests/jobs/{expirationCommandes,planificateur}.test.js`

**Interfaces:**
- Produces: `executerSousVerrou(nom: string, fn: () => Promise<T>, { bailMs = 900_000 } = {}): Promise<{ execute: boolean, resultat?: T }>` dans `verrou.js`. Il acquiert et libère le verrou comme décrit dans les Global Constraints. La libération a lieu dans un `finally`, même si `fn` lève une erreur, et l'erreur est relancée.
- Produces: `recalculerStatuts(maintenant = new Date()): Promise<{ transitions: [{ boutique_id, de, vers }] }>` dans `statutsAbonnements.js`.
  - Il parcourt les boutiques par pages de 500, triées par `id`, via `prismaAdmin`.
  - Pour chacune, il calcule `calculerStatut(b, maintenant, seuil)`. Si le résultat diffère du statut stocké : `updateMany({ where: { id, statut: ancien }, data: { statut: nouveau } })`, et la transition est ajoutée seulement si une ligne a été touchée.
  - Les boutiques bloquées sont recalculées aussi : `bloquee_par_admin` est indépendant du statut.
  - Point d'accroche à laisser en commentaire : `// plan 6 : notifier abonnement.alerte / abonnement.suspendu selon vers`.
- Produces: la règle de réactivation dans `expirerCommandes`. La requête ajoute la condition `boutique: { OR: [{ reactivee_le: null }, { reactivee_le: { lt: limite } }] }`.
- Produces: le planificateur. Chaque passage exécute dans l'ordre `executerSousVerrou('statuts_abonnements', recalculerStatuts)` puis `executerSousVerrou('expiration_commandes', expirerCommandes)`. Chaque tâche est isolée : un échec est journalisé et n'empêche pas l'autre. Il ne journalise qu'en cas de transition ou d'expiration.
- Produces: l'arrêt propre dans `server.js`. Sur `SIGTERM` et `SIGINT` : arrêt du planificateur, `server.close()`, puis `prismaAdmin.$disconnect()`, avec une sortie forcée au bout de 10 s.

- [ ] **Step 1: Tests qui échouent.**
  - `verrou` :
    - deux `executerSousVerrou('x', fn lente)` simultanés → un seul `execute: true`, `fn` appelée une fois ;
    - après la fin, un nouvel appel s'exécute ;
    - une `fn` qui lève une erreur → l'erreur est relancée et le verrou est libéré (l'appel suivant s'exécute) ;
    - un bail expiré (`expire_le` dans le passé, posé à la main) est repris.
  - `recalculerStatuts` :
    - boutique `essai` expirée → `suspendue` ;
    - boutique `active` à 6 jours de l'échéance → `alerte` ;
    - boutique `suspendue` dont `date_fin_abonnement` vient d'être prolongée → `active` ;
    - boutique déjà correcte → aucune transition ;
    - second appel → `transitions` vide.
  - Expiration :
    - boutique avec `reactivee_le = maintenant - 1 h` et une commande `nouvelle` de 120 h → inchangée ;
    - même cas avec `reactivee_le = maintenant - 73 h` → annulée.
  - Planificateur, avec des mocks : les deux tâches sont appelées à chaque passage, et un rejet de la première n'empêche pas la seconde.
- [ ] **Step 2: Lancer** `npx jest tests/jobs -i`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npx jest tests/jobs -i`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(jobs): recalcul horaire des statuts, verrou de tâche, délai après réactivation et arrêt propre`.

### Task 5: Parcours complet et verrouillage de bout en bout

**Files:**
- Create: `tests/parcours/abonnement.parcours.test.js`
- Modify: au besoin, uniquement le code de production nécessaire pour faire passer ces tests. Toute modification est signalée dans le rapport.

**Interfaces:**
- Consumes: toutes les routes des plans 2 à 4. Pour avancer le temps : modifier les dates de la boutique via `prismaAdmin`, ou appeler `recalculerStatuts(maintenant)` avec une date future. Ne jamais toucher à l'horloge du système.

- [ ] **Step 1: Écrire le test de parcours**, dans un seul `test` découpé en étapes commentées :
  1. inscription via `POST /api/auth/inscription` → boutique en `essai`, vitrine ouverte, création de produit OK ;
  2. avec `date_fin_essai` passée → toutes les routes suivantes répondent 403 `BOUTIQUE_SUSPENDUE` : `GET /api/marchand/boutique`, `/produits`, `/commandes`, `/categories`, `/clients`, `/avis`, `/stats`, `PATCH /commandes/:id/statut` sur une commande existante et `POST /images` ;
  3. dans le même état : `GET /api/vitrine/:slug` renvoie `disponible: false` et `POST …/commandes` répond 403 `BOUTIQUE_INDISPONIBLE`, mais le suivi d'une commande existante répond toujours 200 ;
  4. `GET /api/marchand/abonnement` → 200, puis `POST /demandes` → 201 ;
  5. l'admin valide → toutes les routes de l'étape 2 répondent de nouveau 2xx, la vitrine est ouverte et la commande `nouvelle` d'avant la coupure existe toujours ;
  6. `recalculerStatuts(échéance - 6 jours)` → `alerte`, et l'en-tête `X-Abonnement-Alerte` est présent sur `GET /api/marchand/boutique` ;
  7. l'admin bloque la boutique (`prismaAdmin`, `bloquee_par_admin = true`) → `/abonnement` et les autres routes répondent 403 `BOUTIQUE_BLOQUEE`, et la vitrine est indisponible.
- [ ] **Step 2: Test de rétrogradation** (Review Focus 3) : boutique Pro avec 35 produits, demande Starter, validation → la vitrine liste 30 produits et `GET /api/marchand/produits` en renvoie 35 au total, dont 5 avec `visible_en_vitrine: false`.
- [ ] **Step 3: Lancer** `npx jest tests/parcours -i`. Si un test échoue, corriger le code fautif en suivant les Global Constraints et noter chaque correction dans le rapport.
- [ ] **Step 4: Lancer** la suite complète `npm test`. Attendu : PASS (environ 80 s avec la base de test en mémoire).
- [ ] **Step 5: Commit** `test(abonnements): parcours complet essai → suspension → paiement → réactivation → blocage`.

---

## Fin du plan 4 — résultat attendu

- Le commerçant paie par Orange Money et soumet sa référence. L'admin valide ou refuse.
- Une boutique impayée est coupée **côté serveur** : seule la page d'abonnement reste accessible, et le suivi client reste lisible.
- Les statuts sont recalculés chaque heure sous un verrou sûr en multi-instances. Le commerçant réactivé dispose de 72 h avant l'expiration de ses anciennes commandes.
- `npm test` passe en entier.

## Notes pour les plans suivants

- Plan 5 (admin) :
  - réutiliser `creerRoutesAdmin()` ;
  - bloquer et débloquer une boutique en mettant `bloquee_par_admin`, sans toucher au statut ;
  - gérer les formules (CRUD) : une formule désactivée ne peut plus être demandée, mais les demandes déjà en attente restent validables au prix enregistré ;
  - gérer les réglages (`duree_essai_jours`, `seuil_alerte_jours`, `numero_orange_money_plateforme`) et vider le cache des réglages après modification.
- Plan 6 (notifications) : brancher les points d'accroche `abonnement.paiement_soumis`, `abonnement.valide`, `abonnement.refuse`, `abonnement.alerte` et `abonnement.suspendu`. L'email de réactivation peut rappeler le délai de 72 h pour les anciennes commandes.
- Plan 7 (frontend) :
  - la page « Payer mon abonnement » utilise `GET /api/marchand/abonnement` ;
  - si `paiement.numero_orange_money` vaut `null`, afficher « Paiement momentanément indisponible » ;
  - la page Tarifs utilise `GET /api/public/formules` ;
  - toute réponse 403 `BOUTIQUE_SUSPENDUE` redirige vers la page d'abonnement, et 403 `BOUTIQUE_BLOQUEE` vers « contactez le support ».

## Ajouts après la relecture finale du plan 4

**Écarts au texte du plan :**
- **Libération du verrou de tâche.** Elle se limite au bail obtenu (`WHERE nom = … AND expire_le = <valeur rendue à l'acquisition>`). Sans cela, une instance lente libérerait le bail repris par une autre.
- **Transitions de statut gardées par les valeurs lues.** `appliquerTransition(boutiqueLue, vers)` vérifie l'id, le statut et les deux dates. Elle est utilisée par `recalculerStatuts` et par `gardeAbonnement`, si bien qu'une validation admin concurrente n'est jamais écrasée.
- **Note de l'admin à la validation.** Une note vide ou faite de blancs est ignorée, et la note du commerçant est conservée.

**À reprendre plus tard :**
- **Plan 5 :**
  - une seule colonne `note` sert au commerçant et à l'admin, et la note de l'admin remplace celle du commerçant ; ajouter une colonne `note_admin` ;
  - la politique RLS d'insertion des `abonnements` pourrait aussi exiger `statut = 'en_attente'` (aujourd'hui garanti par le code seul).
- **Plan 8 (déploiement) :**
  - l'arrêt propre n'attend pas une tâche en cours ; si elle est coupée, son bail reste pris jusqu'à 15 min et le passage suivant est sauté ;
  - l'erreur de `server.close` est ignorée.
- **Plan 6 :** les transitions ne déclenchent un email que si l'écriture gardée a réussi. `appliquerTransition` renvoie `false` sinon : ne notifier que sur `true`.
