# Promotions — plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Promos temporaires du vendeur sur ses produits (prix réellement réduit, bandeau animé sur l'accueil) et promos de l'admin sur les formules d'abonnement.

**Architecture:** Les prix stockés ne changent jamais. Un module pur `promotions/prix.js` calcule le prix effectif (pourcentage, arrondi 500 GNF inférieur) ; le backend l'applique à la lecture (vitrine, formules) et à l'écriture (commande, demande d'abonnement). Promo vendeur = nouvelle table tenant `promotions` (+ `promotion_produits`) ; promo admin = colonnes sur `formules`.

**Tech Stack:** Express, Prisma 6, PostgreSQL (RLS), Jest + supertest ; React 18, Redux Toolkit, Tailwind, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-promotions-design.md`

## Global Constraints

- Réduction : pourcentage entier de **5 à 90**.
- Prix réduit = `prix × (100 − %) / 100`, arrondi au multiple inférieur de **500 GNF** si `prix >= 10 000`, de **50 GNF** sinon ; si le résultat est `>= prix` ou `< 50`, la promo ne s'applique pas à ce produit.
- Promo active ⇔ `actif = true` et `debut <= now() < fin` (et, pour une promo vendeur, elle couvre encore quelque chose).
- Promo vendeur : titre 2–60 caractères, durée max **90 jours**, `fin > debut`, portée `boutique` | `categorie` | `produits` (1 à 50 produits), une seule promo `actif = true` dont la période chevauche une autre par boutique.
- Promo formule : `promo_pourcentage` 5–90, `promo_libelle` ≤ 40 caractères, `promo_fin > promo_debut` ; vaut pour tous les vendeurs (nouveaux, renouvellements, changements de formule).
- Champs existants inchangés : `produits.prix`, `prix_barre`, `formules.prix_mensuel`, `prix_annuel` gardent les prix normaux dans toutes les réponses ; on **ajoute** des champs.
- Pendant une promo, l'ancien prix barré affiché = `prix` (le `prix_barre` est masqué) ; hors promo, affichage actuel.
- Toute nouvelle table lue/écrite par `app_user` : `ENABLE ROW LEVEL SECURITY` + politique + `GRANT` (Supabase active la RLS partout).
- Montants en `BigInt` côté backend, sérialisés comme aujourd'hui.
- Textes en français. Vitrine : transitions CSS (pas de framer-motion), rien ne bouge sous `prefers-reduced-motion`.
- Tests backend : `npm test` (séquentiel, `--runInBand`), jamais `npx jest` seul sur toute la suite. Frontend : `npx vitest run`.
- Un commit par tâche, message en français terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- Promo qui finit entre l'affichage du panier et la commande : la commande est refusée avec `PRIX_MODIFIE`, rien n'est décrémenté, le client voit le nouveau total (tests en Tâche 5 et 7).
- Produit bon marché (moins de 10 000 GNF) : la réduction reste proche du pourcentage annoncé, jamais un prix à 0 ni supérieur au normal (Tâche 1).
- Catégorie supprimée ou tous les produits d'une promo « produits » supprimés pendant la promo : plus de bandeau, plus de réduction (Tâche 4).
- Un vendeur ne peut ni lire ni modifier la promo d'une autre boutique (RLS + routes) (Tâches 2 et 3).
- Demande d'abonnement créée pendant une promo puis validée après sa fin : le montant réduit est conservé (Tâche 6).

---

## Structure des fichiers

Backend (`conakrymarket-backend/`) :
- `src/modules/promotions/prix.js` — fonctions pures (réduction, activité, couverture).
- `src/modules/promotions/promotion.{routes,controller,service,validation}.js` — CRUD vendeur.
- `src/modules/promotions/promoActive.js` — lecture de la promo active d'une boutique sous `tx`.
- `prisma/schema.prisma`, `prisma/migrations/20261217090000_promotions/migration.sql`.
- Modifiés : `marchand/marchand.routes.js`, `vitrine/{boutique,catalogue,commande,suivi}.service.js`, `vitrine/vitrine.validation.js`, `commandes/commande.service.js`, `abonnements/abonnement.service.js`, `admin/formules.{service,validation}.js`.

Frontend (`conakrymarket-frontend/src/`) :
- `utils/promo.js` — mêmes règles d'affichage (badge, prix barré).
- `components/vitrine/BandeauPromo.jsx`, `components/vitrine/Prix.jsx`.
- `pages/dashboard/Promotions.jsx`, `services/marchand.js` (fonctions promos).
- Modifiés : `ProductCard.jsx`, `pages/vitrine/{AccueilBoutique,FicheProduit,Produits,Panier,Commande,Suivi}.jsx`, `store/cartSlice.js`, `pages/dashboard/CommandeDetail.jsx`, `components/dashboard/BarreLaterale.jsx`, `routes/AppRoutes.jsx`, `pages/admin/Formules.jsx`, `pages/Home.jsx`, `pages/dashboard/Abonnement.jsx`.

---

### Task 1: Règles de prix (module pur)

**Files:**
- Create: `conakrymarket-backend/src/modules/promotions/prix.js`
- Test: `conakrymarket-backend/tests/modules/promotions.prix.test.js`

**Interfaces:**
- Produces:
  - `prixReduit(prix: bigint, pourcentage: number) -> bigint | null` (null si la promo ne s'applique pas)
  - `estActive(promo: { actif, debut, fin }, maintenant: Date) -> boolean`
  - `couvre(promo: { portee, categorie_id, produit_ids: string[] }, produit: { id, categorie_id }) -> boolean`
  - `prixEffectif(produit: { id, categorie_id, prix: bigint }, promo | null) -> { prix_effectif: bigint, reduction: number | null }`

- [ ] **Step 1: Write the failing tests**

```js
const { prixReduit, estActive, couvre, prixEffectif } = require('../../src/modules/promotions/prix');
test.each([
  [150000n, 20, 120000n], [99900n, 10, 89500n], [10000n, 15, 8500n], [9990n, 10, 8950n], [900n, 10, 800n], [500n, 50, 250n],
])('prixReduit(%s, %s) = %s', (p, pc, r) => expect(prixReduit(p, pc)).toBe(r));
test.each([[400n, 90], [40n, 10], [50n, 5]])('prixReduit(%s, %s) = null (pas de réduction)', (p, pc) =>
  expect(prixReduit(p, pc)).toBeNull());
test('estActive : début inclus, fin exclue, actif requis', () => {
  const p = { actif: true, debut: new Date('2026-12-20T00:00Z'), fin: new Date('2026-12-31T00:00Z') };
  expect(estActive(p, new Date('2026-12-20T00:00Z'))).toBe(true);
  expect(estActive(p, new Date('2026-12-31T00:00Z'))).toBe(false);
  expect(estActive({ ...p, actif: false }, new Date('2026-12-25T00:00Z'))).toBe(false);
});
test('couvre selon la portée', () => {
  const prod = { id: 'p1', categorie_id: 'c1' };
  expect(couvre({ portee: 'boutique', produit_ids: [] }, prod)).toBe(true);
  expect(couvre({ portee: 'categorie', categorie_id: 'c1', produit_ids: [] }, prod)).toBe(true);
  expect(couvre({ portee: 'categorie', categorie_id: null, produit_ids: [] }, prod)).toBe(false);
  expect(couvre({ portee: 'produits', produit_ids: ['p2'] }, prod)).toBe(false);
});
test('prixEffectif sans promo ou hors portée : prix normal, reduction null', () => {
  expect(prixEffectif({ id: 'p1', categorie_id: null, prix: 150000n }, null)).toEqual({ prix_effectif: 150000n, reduction: null });
  expect(prixEffectif({ id: 'p1', categorie_id: null, prix: 150000n }, { portee: 'boutique', pourcentage: 20, produit_ids: [] }))
    .toEqual({ prix_effectif: 120000n, reduction: 20 });
});
```

- [ ] **Step 2: Run to verify they fail** — `cd conakrymarket-backend && npx jest tests/modules/promotions.prix.test.js` → FAIL (module introuvable).
- [ ] **Step 3: Implement `prix.js`** — calcul en BigInt : `brut = prix * BigInt(100 - pc) / 100n`, `pas = prix >= 10000n ? 500n : 50n`, `arrondi = brut - brut % pas` ; `null` si `arrondi < 50n || arrondi >= prix`.
- [ ] **Step 4: Run** — même commande → PASS.
- [ ] **Step 5: Commit** — `feat(promotions): règles de calcul du prix réduit`.

### Task 2: Schéma, migration et RLS

**Files:**
- Modify: `conakrymarket-backend/prisma/schema.prisma`
- Create: `conakrymarket-backend/prisma/migrations/20261217090000_promotions/migration.sql`
- Modify: `conakrymarket-backend/tests/db/rls.test.js`, `tests/db/schema.test.js`

**Interfaces:**
- Produces (modèles Prisma) :
  - `Promotion` (`@@map("promotions")`) : `id uuid, boutique_id uuid, titre String, pourcentage Int, portee PorteePromotion, categorie_id uuid? (FK categories ON DELETE SET NULL), debut, fin, actif Boolean @default(true), cree_le, modifie_le` ; index `(boutique_id, debut, fin)`.
  - `enum PorteePromotion { boutique categorie produits }`.
  - `PromotionProduit` (`@@map("promotion_produits")`) : `promotion_id` (FK cascade), `produit_id` (FK produits cascade), `boutique_id` ; `@@id([promotion_id, produit_id])`.
  - `CommandeArticle.prix_normal BigInt?` ; `Commande.promotion_titre String?`, `Commande.promotion_pourcentage Int?`.
  - `Formule.promo_pourcentage Int?`, `promo_libelle String?`, `promo_debut DateTime? @db.Timestamptz(6)`, `promo_fin DateTime? @db.Timestamptz(6)`.

- [ ] **Step 1: Write the failing tests** in `tests/db/rls.test.js` :
  - `withBoutique(A)` ne voit pas la promotion de B (`tx.promotion.findMany()` → seulement A) ; ne peut pas créer une promotion pour B (rejet RLS) ; idem `promotionProduit`.
  - Dans `tests/db/schema.test.js`, ajouter `'promotion_produits','promotions'` à la liste attendue des tables RLS.
  - Contraintes SQL : insertion d'une promo avec `pourcentage = 4` ou `fin <= debut` rejetée (CHECK).
- [ ] **Step 2: Run** — `npx jest --runInBand tests/db` → FAIL.
- [ ] **Step 3: Schéma + migration** — créer via `npx prisma migrate dev --create-only --name promotions` (jamais `migrate reset`), puis ajouter à la main dans le SQL : CHECK `pourcentage BETWEEN 5 AND 90`, CHECK `fin > debut`, CHECK formules `promo_pourcentage IS NULL OR promo_pourcentage BETWEEN 5 AND 90`, `ENABLE ROW LEVEL SECURITY` + politique `tenant_isolation` (même texte que `20261207123059_rls`) + `GRANT SELECT, INSERT, UPDATE, DELETE` à `app_user` sur `promotions` et `promotion_produits`. Renommer le dossier en `20261217090000_promotions`. `npx prisma migrate deploy` puis `npx prisma generate` (arrêter le serveur de prévisualisation avant : EPERM).
- [ ] **Step 4: Run** — `npx jest --runInBand tests/db` → PASS.
- [ ] **Step 5: Commit** — `feat(promotions): tables promotions et colonnes de promo`.

### Task 3: CRUD des promos (API vendeur)

**Files:**
- Create: `conakrymarket-backend/src/modules/promotions/promotion.{routes,controller,service,validation}.js`
- Modify: `conakrymarket-backend/src/modules/marchand/marchand.routes.js` (monter `/promotions` après `gardeAbonnement`)
- Test: `conakrymarket-backend/tests/modules/marchand.promotions.test.js`

**Interfaces:**
- Consumes: modèles Task 2.
- Produces (sous `/api/marchand/promotions`, forme `formePromo`) :
  - `GET /` → `{ promotions: [...] }` (actives et programmées + 10 dernières terminées, tri `debut desc`), chaque élément : `{ id, titre, pourcentage, portee, categorie: {id, nom} | null, produit_ids, debut, fin, actif, etat: 'en_cours' | 'programmee' | 'terminee' }`.
  - `POST /` corps `{ titre, pourcentage, portee, categorie_id?, produit_ids?, debut?, fin }` → 201 `{ promotion }` (`debut` absent = maintenant).
  - `PATCH /:id` (seulement si `etat = 'programmee'`, sinon 409 `PROMO_NON_MODIFIABLE`).
  - `POST /:id/arreter` → `actif = false` (409 si déjà terminée).
  - `DELETE /:id` (seulement programmée, sinon 409 `PROMO_NON_MODIFIABLE`).
  - Codes : `PROMO_CHEVAUCHEMENT` (409), `VALIDATION` (400) pour durée > 90 j, `fin <= debut`, `fin` dans le passé, catégorie/produits d'une autre boutique ou inexistants.

- [ ] **Step 1: Write the failing tests** (supertest, style de `marchand.produits.test.js`) :
  - création portée boutique → 201, `etat: 'en_cours'` ;
  - seconde promo chevauchante → 409 `PROMO_CHEVAUCHEMENT` ; après `POST /:id/arreter` de la première, la seconde passe (201) ;
  - portée `categorie` sans `categorie_id` → 400 ; portée `produits` avec un produit de la boutique B → 400 ; 51 produits → 400 ;
  - `pourcentage: 95` → 400 ; durée 91 jours → 400 ;
  - `PATCH` d'une promo en cours → 409 `PROMO_NON_MODIFIABLE` ; `PATCH` d'une programmée qui ne chevauche qu'elle-même → 200 ;
  - le vendeur B reçoit 404 sur `PATCH /:idDeA`.
- [ ] **Step 2: Run** — `npx jest --runInBand tests/modules/marchand.promotions.test.js` → FAIL.
- [ ] **Step 3: Implement** — tout sous `withBoutique` ; chevauchement : `findFirst({ where: { boutique_id, actif: true, id: { not: id }, debut: { lt: fin }, fin: { gt: debut } } })` ; `produit_ids` remplacés en bloc (deleteMany + createMany) dans la même transaction.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(promotions): gestion des promos par le vendeur`.

### Task 4: Promo visible en vitrine (lecture)

**Files:**
- Create: `conakrymarket-backend/src/modules/promotions/promoActive.js`
- Modify: `src/modules/vitrine/boutique.service.js`, `src/modules/vitrine/catalogue.service.js`, `src/modules/vitrine/vitrine.validation.js` (`promo` booléen optionnel dans `listeProduitsQuery`)
- Test: `tests/modules/vitrine.catalogue.test.js`, `tests/modules/vitrine.boutique.test.js`

**Interfaces:**
- Consumes: `prixEffectif`, `estActive`, `couvre` (Task 1).
- Produces:
  - `lirePromoActive(tx, boutiqueId: string, maintenant = new Date()) -> { id, titre, pourcentage, portee, categorie_id, categorie: {nom, slug} | null, produit_ids: string[], fin } | null` — null si aucune active ou si elle ne couvre plus rien (catégorie nulle, 0 produit).
  - `GET /api/vitrine/:slug` → ajoute `promotion: { titre, pourcentage, portee, categorie: {nom, slug} | null, fin } | null`.
  - Cartes produit (`listerProduits`) et `lireProduit` → ajoutent `prix_effectif` et `reduction` (number | null), et `categorie_id` n'est pas exposé.
  - `GET /:slug/produits?promo=true` → seulement les produits avec `reduction !== null` (filtre `where` selon la portée, puis exclusion de ceux où `prixReduit` renvoie null).

- [ ] **Step 1: Write the failing tests**:
  - boutique avec promo active `-20 %` portée boutique, produit à 150 000 → carte `{ prix: 150000, prix_effectif: 120000, reduction: 20 }` ;
  - produit à 900 → `{ prix_effectif: 900, reduction: null }` ;
  - promo programmée (début demain) → `promotion: null`, `reduction: null` ;
  - promo portée catégorie, catégorie supprimée (`prismaAdmin.categorie.delete`) → `promotion: null` ;
  - promo portée produits dont le seul produit est supprimé → `promotion: null` ;
  - `?promo=true` ne renvoie que les produits réduits, `total` cohérent.
- [ ] **Step 2: Run** — `npx jest --runInBand tests/modules/vitrine.catalogue.test.js tests/modules/vitrine.boutique.test.js` → FAIL.
- [ ] **Step 3: Implement** (une seule lecture de la promo par requête, dans la transaction existante).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(vitrine): prix réduits et promo active dans l'API`.

### Task 5: Commande au prix réduit

**Files:**
- Modify: `src/modules/vitrine/commande.service.js`, `src/modules/vitrine/vitrine.validation.js`, `src/modules/commandes/commande.service.js` (détail vendeur), `src/modules/vitrine/suivi.service.js`
- Test: `tests/modules/vitrine.commande.test.js`, `tests/modules/marchand.commandes.test.js`, `tests/modules/vitrine.suivi.test.js`

**Interfaces:**
- Consumes: `lirePromoActive`, `prixEffectif`.
- Produces:
  - `commandeBody` : nouveau champ **obligatoire** `total_attendu: z.number().int().nonnegative()`.
  - Erreur `PRIX_MODIFIE` (409) : `details: { total: number, articles: [{ produit_id, prix_effectif, reduction }] }`.
  - Détail vendeur et suivi : chaque article ajoute `prix_normal` (null si pas de promo) ; la commande ajoute `promotion: { titre, pourcentage } | null`.

- [ ] **Step 1: Write the failing tests**:
  - promo -20 % active, produit 150 000 × 2, `total_attendu: 240000` → 201, `prix_unitaire 120000`, `prix_normal 150000`, `promotion_titre` enregistré ;
  - même commande avec `total_attendu: 300000` → 409 `PRIX_MODIFIE`, `details.total === 240000`, stock inchangé, `prochain_numero_commande` inchangé ;
  - sans `total_attendu` → 400 `VALIDATION` ;
  - sans promo → `prix_normal: null`, `promotion: null` ;
  - suivi et détail vendeur exposent `prix_normal` et `promotion`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — lire la promo et calculer les prix juste après le chargement des produits, **avant** le décrément de stock ; comparer `BigInt(total_attendu)` au total calculé ; adapter les tests existants qui postent une commande (ajouter `total_attendu`).
- [ ] **Step 4: Run** — `npm test` (suite complète, séquentielle) → PASS.
- [ ] **Step 5: Commit** — `feat(commandes): prix réduit appliqué et vérifié à la commande`.

### Task 6: Promo de l'admin sur les formules

**Files:**
- Modify: `src/modules/admin/formules.{validation,service}.js`, `src/modules/abonnements/abonnement.service.js`
- Test: `tests/modules/admin.formules.test.js`, `tests/modules/public.formules.test.js`, `tests/modules/marchand.abonnement.test.js`

**Interfaces:**
- Consumes: `prixReduit`.
- Produces:
  - Admin `PATCH /api/admin/formules/:id` accepte `promo: { pourcentage, libelle, debut, fin } | null` (null retire la promo).
  - `formeFormule` (public + vendeur) ajoute `promo: { pourcentage, libelle, fin } | null`, `prix_mensuel_promo`, `prix_annuel_promo` (null sans promo active) ; `prix_mensuel` / `prix_annuel` inchangés.
  - `creerDemande` : `montant` = prix promo si promo active au moment de la création.

- [ ] **Step 1: Write the failing tests**:
  - admin pose une promo -30 % sur une formule à 100 000/mois → `GET /api/public/formules` : `prix_mensuel: 100000`, `prix_mensuel_promo: 70000`, `promo.libelle` ;
  - promo expirée → champs promo null ;
  - demande d'abonnement pendant la promo → `montant 70000` ; puis on fait expirer la promo (`prismaAdmin.formule.update`) → la demande garde 70000 ;
  - `promo: { pourcentage: 3 }` → 400 ; `promo: null` → promo retirée.
  - Le cache public (`max-age=300`) est accepté : pas de test dessus.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat(abonnements): promo de la plateforme sur les formules`.

### Task 7: Vitrine — prix réduits, panier et commande

**Files:**
- Create: `conakrymarket-frontend/src/components/vitrine/Prix.jsx`
- Modify: `src/components/ProductCard.jsx`, `src/pages/vitrine/FicheProduit.jsx`, `src/pages/vitrine/Produits.jsx` (filtre `?promo=1` → `promo: true`, titre « Produits en promo »), `src/store/cartSlice.js`, `src/pages/vitrine/Commande.jsx`, `src/pages/vitrine/Suivi.jsx`
- Test: `src/test/prix.test.jsx`, `src/test/vitrine.commande.test.jsx`, `src/test/cartSlice.test.js` (existant ou à créer)

**Interfaces:**
- Consumes: champs API Tasks 4–5.
- Produces:
  - `<Prix prix prixEffectif reduction prixBarre taille="carte" | "fiche" />` : avec réduction → prix réduit + prix normal barré + badge `-20 %` ; sinon affichage actuel (`prix_barre` barré s'il existe).
  - Action Redux `majPrix({ slug, prix: { [produit_id]: number } })`.
  - Le panier enregistre `prix = prix_effectif` à l'ajout.

- [ ] **Step 1: Write the failing tests**:
  - `Prix` : `reduction 20` → textes « 120 000 GNF », « 150 000 GNF » (barré, `line-through`), « -20 % » ; `prixBarre` ignoré quand réduction ;
  - Commande : le corps envoyé contient `total_attendu` égal au total affiché ; réponse 409 `PRIX_MODIFIE` → message « Le prix a changé : la promo est terminée ou a commencé. Nouveau total : 240 000 GNF. Vérifiez et confirmez à nouveau. », prix du panier mis à jour, formulaire conservé ; un second envoi part avec le nouveau total ;
  - Suivi : article avec `prix_normal` → prix normal barré + prix payé, et ligne « Promo : Soldes (-20 %) ».
- [ ] **Step 2: Run** — `cd conakrymarket-frontend && npx vitest run src/test/prix.test.jsx src/test/vitrine.commande.test.jsx` → FAIL.
- [ ] **Step 3: Implement.** **Step 4:** `npx vitest run` → PASS.
- [ ] **Step 5: Commit** — `feat(vitrine): affichage des prix réduits et commande au prix promo`.

### Task 8: Bandeau de promo animé sur l'accueil

**Files:**
- Create: `conakrymarket-frontend/src/components/vitrine/BandeauPromo.jsx`
- Modify: `src/pages/vitrine/AccueilBoutique.jsx` (sous `DiaporamaAccueil`), `tailwind.config.js` ou CSS global (keyframes)
- Test: `src/test/bandeauPromo.test.jsx`

**Interfaces:**
- Consumes: `boutique.promotion` (Task 4).
- Produces: `<BandeauPromo promotion slug maintenant? />` ; `tempsRestant(fin: Date, maintenant: Date) -> string` exporté.

- [ ] **Step 1: Write the failing tests** (timers simulés) :
  - `tempsRestant` : 3 j 4 h → « Plus que 3 j 4 h » ; 5 h 12 min → « Plus que 5 h 12 min » ; 40 min → « Plus que 40 min » ;
  - le bandeau affiche titre, « -20 % », « sur toute la boutique » / « sur la catégorie Femmes » / « sur une sélection de produits », lien « Voir les produits en promo » vers `/b/:slug/produits?promo=1` ;
  - le compte à rebours se met à jour après `vi.advanceTimersByTime(60_000)` ;
  - à la fin (`fin` dépassée), le bandeau disparaît ;
  - `promotion: null` → rien.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — fond couleur de la boutique (`bg-boutique text-sur-boutique`), entrée en glissement + un passage de reflet (CSS `@keyframes`, une fois), désactivés par `motion-reduce:` ; mise à jour toutes les 60 s via `setInterval`.
- [ ] **Step 4: Run** → PASS ; build `npm run build` OK.
- [ ] **Step 5: Commit** — `feat(vitrine): bandeau animé de la promo sur l'accueil`.

### Task 9: Page « Promotions » du tableau de bord vendeur

**Files:**
- Create: `conakrymarket-frontend/src/pages/dashboard/Promotions.jsx`
- Modify: `src/services/marchand.js` (`listerPromotions`, `creerPromotion`, `modifierPromotion`, `arreterPromotion`, `supprimerPromotion`), `src/components/dashboard/BarreLaterale.jsx` (entrée « Promotions », icône `FiPercent`, après « Catégories »), `src/routes/AppRoutes.jsx` (`/dashboard/promotions`), `src/pages/dashboard/CommandeDetail.jsx` (prix normal barré + ligne promo)
- Test: `src/test/dashboard.promotions.test.jsx`

**Interfaces:**
- Consumes: API Task 3 ; `BandeauPromo` (Task 8) pour l'aperçu.

- [ ] **Step 1: Write the failing tests** (api mocké comme `dashboard.produits.test.jsx`) :
  - liste en trois groupes « En cours », « Programmées », « Terminées » ;
  - formulaire : titre, pourcentage (curseur + champ, 5–90), portée (« Toute la boutique » / « Une catégorie » / « Des produits choisis »), début (vide = maintenant), fin ; envoi → `POST /marchand/promotions` avec les bons champs ;
  - aperçu du bandeau visible et mis à jour quand on tape le titre ;
  - 409 `PROMO_CHEVAUCHEMENT` → message « Une autre promo est déjà prévue sur cette période. Arrêtez-la ou choisissez d'autres dates. » ;
  - « Arrêter la promo » demande confirmation puis appelle `/arreter` ;
  - CommandeDetail : article avec `prix_normal` → prix normal barré et ligne « Promo : … (-20 %) ».
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4:** `npx vitest run` → PASS.
- [ ] **Step 5: Commit** — `feat(dashboard): page Promotions du vendeur`.

### Task 10: Promo des formules — admin, tarifs et abonnement

**Files:**
- Modify: `conakrymarket-frontend/src/pages/admin/Formules.jsx`, `src/services/admin.js`, `src/pages/Home.jsx` (section tarifs), `src/pages/dashboard/Abonnement.jsx`
- Test: `src/test/admin.formules.test.jsx` (existant ou à créer), `src/test/accueil.test.jsx`, `src/test/dashboard.abonnement.test.jsx` (existant ou à créer)

**Interfaces:**
- Consumes: champs API Task 6 ; `<Prix>` (Task 7) réutilisable pour le prix barré.

- [ ] **Step 1: Write the failing tests**:
  - admin : section « Promotion » par formule (pourcentage, libellé, début, fin) → `PATCH` avec `promo` ; bouton « Retirer la promo » → `promo: null` ;
  - tarifs (Home) et page Abonnement : formule avec `prix_mensuel_promo` → prix normal barré, prix réduit, badge « Offre de lancement · jusqu'au 31 déc. » ; sans promo → affichage actuel ;
  - page Abonnement : le montant annoncé avant d'envoyer la demande est le prix promo.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4:** `npx vitest run` → PASS ; `npm run build` OK.
- [ ] **Step 5: Commit** — `feat(abonnements): affichage des promos de formules`.

### Task 11: Vérification de bout en bout

- [ ] Rebuild frontend, redémarrer la prévisualisation `backend`, créer en local (compte de test de la boutique de démo) une promo -20 % sur Mode Fanta ; vérifier : bandeau animé, compte à rebours, badges, filtre « en promo », panier, commande au prix réduit, détail vendeur ; arrêter la promo → bandeau disparu, prix normaux ; vérifier en taille téléphone et PC.
- [ ] Poser une promo sur une formule en admin local → tarifs de l'accueil et page Abonnement.
- [ ] `npm test` (backend) et `npx vitest run` (frontend) verts.
