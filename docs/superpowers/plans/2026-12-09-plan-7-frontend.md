# Plan 7 — Frontend multi-boutiques et page d'accueil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Brancher le frontend React sur la nouvelle API (plans 1 à 6), sans changer le design. Il comporte quatre espaces :
- **plateforme :** accueil commercial, inscription, connexion, mot de passe oublié ;
- **vitrine de chaque boutique :** `/b/:slug/*` ;
- **dashboard marchand :** `/dashboard/*` ;
- **admin plateforme :** `/admin/*`.

**Architecture:**
- **Application.** Une seule app React 18 / Vite, avec un layout par espace. Les pages et composants existants (Tailwind, thème orange/vert, framer-motion, Chart.js, react-icons, react-hot-toast) sont **réutilisés et rebranchés**, pas redessinés.
- **Appels réseau.** Ils passent tous par un client axios unique, qui traduit les codes d'erreur de l'API en comportements : redirection vers l'abonnement, déconnexion, rechargement.
- **État global.** Le store Redux garde `auth` (marchand ou admin) et `cart` (un panier par slug de boutique).
- **Comptes clients.** Les pages de l'ancien modèle à comptes clients (historique, profil client, avis connecté) sont supprimées.

**Tech Stack:** React 18, Vite 5, React Router 6, Redux Toolkit 2, axios, Tailwind 3, framer-motion, Chart.js / react-chartjs-2, react-hot-toast. Tests : **Vitest + @testing-library/react + jsdom** (ajoutés par ce plan).

**Spec:** `docs/superpowers/specs/2026-12-07-plateforme-multi-boutiques-design.md`, sections suivantes :
- §6.1 (espaces), §6.2 (inscription), §6.3 (vitrine), §6.4 (commande, suivi, avis) ;
- §6.5 (abonnement, coupure), §6.6 (dashboard), §6.7 (admin), §6.8 (page d'accueil) ;
- §7.6 (frontend) et §8 (design inchangé, mobile, connexion lente).

**Base de code :**
- **Frontend :** `conakrymarket-frontend/` (pages, composants, services, store existants).
- **API :** `conakrymarket-backend/src/modules/**/*.routes.js` et leurs `*.validation.js`. Ce sont les **contrats exacts** des corps de requête et de réponse : les lire avant d'appeler une route.
- **Notes « Plan 7 »** à la fin des plans 2 à 6 dans `docs/superpowers/plans/`, en particulier :
  - liens `/dashboard/commandes`, `/dashboard/abonnement` et `/admin/abonnements` ;
  - routes `/b/:slug/suivi/:jeton` et `/reinitialiser-mot-de-passe/:jeton` ;
  - nouveau `token` après un changement de mot de passe ;
  - recharger la commande après un 409 de statut ;
  - `note_admin` comme motif de refus ;
  - `paiement.numero_orange_money` qui peut valoir `null` ;
  - en-tête `X-Abonnement-Alerte`.

## Global Constraints

- **Design inchangé.** Les classes Tailwind, couleurs, animations framer-motion et composants (Navbar, Footer, ProductCard, CartItem, FilterSidebar, ReviewCard, graphiques) sont réutilisés. Une nouvelle page reprend le style des pages voisines. Les textes sont en français et les montants en GNF via `formatPrice`.
- **Appels réseau.** Uniquement via `src/services/api.js`, avec `baseURL: '/api'` et le proxy Vite déjà configuré. Un service par domaine dans `src/services/` : `plateforme`, `auth`, `vitrine`, `marchand`, `admin`. Aucun appel à une route `/api` supprimée (`/api/produits`, `/api/commandes`, `/api/dashboard`, `/api/avis`, `/api/abonnements`).
- **Traitement des erreurs dans l'intercepteur axios :**

  | Réponse | Comportement |
  |---|---|
  | `401` | Vider la session, toast « Session expirée », redirection vers `/connexion?retour=<chemin>`. Exception : sur `/connexion` et sur les routes publiques, pas de redirection. |
  | `403 BOUTIQUE_SUSPENDUE` | Redirection vers `/dashboard/abonnement`. |
  | `403 BOUTIQUE_BLOQUEE` | Redirection vers `/dashboard/bloquee`. |
  | `400 VALIDATION` | Pas de toast global : la page affiche `erreurs[]` champ par champ. |
  | `409` | Toast avec le `message` de l'API. Une page peut demander à le gérer elle-même avec `config.silencieux = true`. |
  | `5xx` ou réseau | Toast générique. |

  La règle `config.silencieux` vaut pour toute réponse : la page gère alors l'erreur elle-même.
- **Session.** Le jeton et l'utilisateur sont dans `localStorage` (`token`, `utilisateur`), et la boutique du marchand est rechargée par `GET /api/marchand/boutique`. Rôles : `marchand` et `admin`. Après un changement de mot de passe, le nouveau `token` renvoyé remplace l'ancien.
- **Panier par boutique.** La clé `localStorage` est `panier:<slug>`, et l'état Redux est `cart.parSlug[slug] = [{ produit_id, slug_produit, nom, prix, image, quantite }]`. On ne mélange jamais deux boutiques. À la commande, seuls `produit_id` et `quantite` sont envoyés : les prix sont recalculés par le serveur.
- **Routes :**

  | Espace | Routes |
  |---|---|
  | Plateforme | `/`, `/inscription`, `/connexion`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe/:jeton` |
  | Vitrine | `/b/:slug`, `/b/:slug/produits`, `/b/:slug/produits/:produitSlug`, `/b/:slug/panier`, `/b/:slug/commande`, `/b/:slug/commande/confirmation`, `/b/:slug/suivi/:jeton` |
  | Dashboard (`marchand`) | `/dashboard`, `/dashboard/produits`, `/dashboard/produits/nouveau`, `/dashboard/produits/:id`, `/dashboard/categories`, `/dashboard/commandes`, `/dashboard/commandes/:id`, `/dashboard/clients`, `/dashboard/avis`, `/dashboard/reglages`, `/dashboard/abonnement`, `/dashboard/profil`, `/dashboard/bloquee` |
  | Admin (`admin`) | `/admin`, `/admin/boutiques`, `/admin/boutiques/:id`, `/admin/abonnements`, `/admin/formules`, `/admin/reglages`, `/admin/emails`, `/admin/profil` |

  Toute autre route affiche une page 404 dans le style existant.
- **Gardes de route.**
  - Non connecté → `/connexion?retour=…`.
  - Mauvais rôle → l'espace du rôle : `/dashboard` ou `/admin`.
  - Après connexion → `retour` s'il appartient à l'espace du rôle, sinon l'espace du rôle.
- **Vitrine :**
  - La couleur de la boutique passe par la variable CSS `--couleur-boutique`, posée sur le layout de la vitrine. Les accents orange de la vitrine utilisent cette variable, et les autres espaces gardent l'orange.
  - Une boutique indisponible (`disponible: false`) affiche une page « Boutique momentanément indisponible ». Le suivi de commande reste accessible.
  - Le pied de page de la boutique affiche « Propulsé par ConakryMarket » (lien vers `/`) seulement si `afficher_mention` est vrai.
  - Un bouton WhatsApp flottant (`https://wa.me/<numéro sans + ni espaces>`) apparaît si la boutique a un WhatsApp.
- **Légèreté.** Les espaces dashboard et admin, ainsi que Chart.js, sont chargés à la demande (`React.lazy`), pour ne pas alourdir la vitrine. Les images de produits sont affichées en taille réduite via une transformation d'URL Cloudinary, par exemple `f_auto,q_auto,w_600` insérée après `/upload/`. Les URL non Cloudinary sont laissées telles quelles.
- **Tests.** Vitest, Testing Library et jsdom, avec le module `api` simulé (`vi.mock`). `npm test` lance `vitest run`. `npm run build` doit réussir sans avertissement d'import manquant. Pas de test visuel.
- **Hors de ce plan :**
  - l'injection Open Graph pour `/b/*` (§7.6), qui relève du plan 8 (déploiement) ;
  - les notifications par SMS ou WhatsApp.

## Review Focus

1. **Un client remplit son panier chez la boutique A puis va chez la boutique B.** Le panier de B est vide, celui de A est intact au retour, et une commande chez B n'envoie jamais un article de A. Tests dans les Tasks 1 et 3.
2. **La boutique d'un commerçant connecté est suspendue pendant qu'il travaille.** La requête suivante l'amène sur `/dashboard/abonnement`, où il peut payer. Les autres pages du dashboard y renvoient tant que la suspension dure. Une boutique bloquée l'amène sur `/dashboard/bloquee`. Tests dans les Tasks 1 et 5.
3. **Deux onglets changent le statut de la même commande.** Le second reçoit 409 : la page recharge la commande et affiche le statut réel, sans état faux. Test dans la Task 5.
4. **Le commerçant change son slug.** Un avertissement clair dit que l'ancien lien cesse de fonctionner. Après confirmation, le bouton « Copier mon lien » donne le nouveau lien. Test dans la Task 5.
5. **Le client revient sur son lien de suivi après la livraison.** Il peut noter chaque article une seule fois. Une boutique devenue indisponible affiche quand même le suivi. Test dans la Task 3.
6. **Une erreur de validation de l'API.** Chaque formulaire (inscription, produit, checkout, réglages) affiche le message sous le bon champ, à partir de `erreurs[].champ`, au lieu d'un toast générique. Tests dans les Tasks 2, 3 et 4.

---

### Task 1: Socle (tests, client API, store, routes et layouts)

**Files:**
- Create: `vitest.config.js` (ou section `test` de `vite.config.js`), `src/test/setup.js`, `src/services/{plateforme,vitrine,marchand,admin}.js`, `src/layouts/{PlateformeLayout,VitrineLayout,DashboardLayout,AdminLayout}.jsx`, `src/routes/{Gardes,AppRoutes}.jsx`, `src/pages/NotFound.jsx`, `src/utils/erreursChamps.js`, `src/utils/imageCloudinary.js`, `src/test/{api,cartSlice,authSlice,gardes,utils}.test.{js,jsx}`
- Modify: `package.json` (devDependencies `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` ; scripts `test`), `src/services/{api,auth}.js`, `src/store/{authSlice,cartSlice,store}.js`, `src/hooks/{useAuth,useCart}.js`, `src/App.jsx`, `src/main.jsx`, `src/utils/formatPrice.js`

**Interfaces:**
- Produces: `api` (axios) avec les règles de l'intercepteur des Global Constraints.
- Produces: dans `erreursChamps.js`, `erreursParChamp(erreurAxios) → { [champ]: message }`. Elle lit `response.data.erreurs`, et le champ `boutique.nom` donne la clé `'boutique.nom'`.
- Produces: dans `imageCloudinary.js`, `imageOptimisee(url, largeur = 600) → string`.
- Produces: `formatPrice(n) → '150 000 GNF'`, qui accepte un nombre ou une chaîne de chiffres.
- Produces: le slice `auth`, avec l'état `{ token, utilisateur, boutique }` et les actions `connecte({ token, utilisateur, boutique? })`, `deconnecte()`, `jetonRenouvele(token)` et `boutiqueChargee(boutique)`. Il est persisté dans `localStorage`.
- Produces: le slice `cart`, avec les actions `ajouter({ slug, article })`, `changerQuantite({ slug, produit_id, quantite })`, `retirer({ slug, produit_id })` et `vider(slug)`, et les sélecteurs `selectPanier(slug)` et `selectTotal(slug)`. Il est persisté dans `panier:<slug>`.
- Produces: les services, une fonction par route de l'API, organisés ainsi :
  - `plateforme` : `formules`, `chiffres`, `boutiquesVitrines` ;
  - `auth` : `inscription`, `connexion`, `moi`, `modifierProfil`, `changerMotDePasse`, `motDePasseOublie`, `reinitialiser` ;
  - `vitrine` : les routes `/api/vitrine/:slug/*` ;
  - `marchand` : les routes `/api/marchand/*`, dont `televerserImage(fichier)` en `multipart` ;
  - `admin` : les routes `/api/admin/*`.
  
  Chaque fonction renvoie `response.data`. `marchand.lireBoutique` renvoie aussi `alerteJours`, lu dans l'en-tête `X-Abonnement-Alerte` (nombre ou `null`).
- Produces: `AppRoutes` avec toutes les routes des Global Constraints. Les pages non encore écrites sont des **placeholders** nommés (« À venir : … »), que les tâches suivantes remplacent. Les gardes `RouteMarchand` et `RouteAdmin` sont posées. Les layouts du dashboard et de l'admin, et leurs pages, sont chargés en lazy.
- Note : les codes d'erreur cités dans ce plan (`SLUG_PRIS`, `SLUG_RESERVE`, `EMAIL_UTILISE`, `STOCK_INSUFFISANT`, `PRODUIT_INDISPONIBLE`, `MODE_PAIEMENT_INDISPONIBLE`, `LIMITE_FORMULE`, `STATUT_CONFLIT`, `TRANSITION_INVALIDE`, `JETON_INVALIDE`…) sont ceux du backend ; vérifier par `grep` avant d'en traiter un nouveau.
- Removed: les routes et l'usage des anciennes pages client et vendeur dans `App.jsx`. Les fichiers eux-mêmes sont supprimés à la Task 7, une fois leurs morceaux réutilisés.

- [ ] **Step 1: Tests qui échouent.**
  - **`api` :**
    - un 401 vide `token` et `utilisateur` et redirige vers `/connexion?retour=/dashboard/produits` ;
    - un 403 `BOUTIQUE_SUSPENDUE` redirige vers `/dashboard/abonnement` ;
    - un 400 `VALIDATION` n'appelle pas `toast.error` ;
    - un 409 avec `silencieux: true` n'appelle pas `toast.error`.
  - **`cartSlice`** (Review Focus 1) : des articles ajoutés à `a` et `b` restent séparés ; `vider('a')` laisse `b` intact ; le rechargement depuis `localStorage` restaure les deux paniers.
  - **`authSlice`** : `jetonRenouvele` remplace le jeton, et `localStorage` suit.
  - **Gardes :** un visiteur sur `/dashboard` est envoyé vers `/connexion?retour=%2Fdashboard` ; un admin sur `/dashboard` est envoyé vers `/admin`.
  - **Utilitaires :**
    - `erreursParChamp` sur `{ erreurs: [{ champ: 'telephone', message: 'Téléphone invalide' }] }` → `{ telephone: 'Téléphone invalide' }` ;
    - `imageOptimisee('https://res.cloudinary.com/x/image/upload/v1/a.jpg')` → `'https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_600/v1/a.jpg'` ;
    - `formatPrice(150000) === '150 000 GNF'`.
- [ ] **Step 2: Lancer** `npm test` dans `conakrymarket-frontend/`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS et build OK.
- [ ] **Step 5: Commit** `feat(front): socle multi-espaces, client API, panier par boutique et tests`.

### Task 2: Espace plateforme (accueil, inscription, connexion, mot de passe oublié)

**Files:**
- Modify: `src/pages/{Home,Register,Login}.jsx`, `src/components/{Navbar,Footer}.jsx` (version plateforme)
- Create: `src/pages/{MotDePasseOublie,ReinitialiserMotDePasse}.jsx`, `src/utils/slug.js`, `src/test/{slug,inscription,connexion,accueil}.test.{js,jsx}`
- Delete: `src/pages/admin/AdminLogin.jsx` (connexion unique)

**Interfaces:**
- Produces: la page `Home`. Elle garde la même structure, les mêmes sections et les mêmes animations ; seul le contenu change (spec §6.8).
  - **Hero :** « Créez votre boutique en ligne en 5 minutes », avec un bouton « Créer ma boutique » vers `/inscription`.
  - **Avantages :** lien à partager, commandes WhatsApp, Orange Money, pas de compte client.
  - **Comment ça marche :** 3 étapes.
  - **Types de commerces :** mode, électronique, alimentation, agricole.
  - **Boutiques vitrines :** données de `/api/public/boutiques-vitrines` ; la section est cachée si la liste est vide.
  - **Chiffres :** données de `/api/public/chiffres`.
  - **Tarifs :** données de `/api/public/formules`, prix mensuel et annuel, « Produits illimités » si `max_produits` vaut `null`.
  - **FAQ :** 5 questions au moins (paiement, essai de 14 jours, lien, commandes, coupure).
- Produces: dans `slug.js`, `slugifier(nom)`, alignée sur `conakrymarket-backend/src/modules/boutiques/slug.js` (minuscules, accents retirés, `[a-z0-9-]`, 3 à 40 caractères).
- Produces: la page `Register`, un formulaire unique (spec §6.2).
  - Champs : nom, téléphone, email, mot de passe, nom de la boutique, slug et ville.
  - Le slug est pré-rempli par `slugifier(nom de la boutique)` tant que l'utilisateur ne l'a pas modifié. L'aperçu du lien (`<origin>/b/<slug>`) s'affiche en direct.
  - Les erreurs s'affichent par champ (Review Focus 6). Un `409` sur le slug ou l'email s'affiche sous le champ concerné.
  - En cas de succès : `connecte(...)`, puis redirection vers `/dashboard`.
- Produces: la page `Login`, unique, qui redirige selon le rôle ou vers `retour`. Elle contient le lien « Mot de passe oublié ? ».
- Produces: la page `MotDePasseOublie`, qui affiche toujours le message générique de l'API après l'envoi.
- Produces: la page `ReinitialiserMotDePasse`.
  - Elle demande le nouveau mot de passe et sa confirmation, identiques.
  - En cas de succès : toast, puis redirection vers `/connexion`.
  - Sur `JETON_INVALIDE` : message « Lien invalide ou expiré », avec un lien vers `/mot-de-passe-oublie`.

- [ ] **Step 1: Tests qui échouent.**
  - `slugifier('Boutique Fanta & Fils — Kaloum')` → `'boutique-fanta-fils-kaloum'`.
  - **Inscription :**
    - taper le nom de la boutique remplit le slug ;
    - un slug modifié à la main n'est plus écrasé ;
    - un 400 de l'API avec `erreurs: [{ champ: 'telephone' }]` affiche le message sous le téléphone ;
    - un 409 `SLUG_PRIS` s'affiche sous le slug.
  - **Connexion :** un admin est redirigé vers `/admin`, un marchand avec `?retour=/dashboard/produits` vers cette page.
  - **Accueil :**
    - les formules simulées sont rendues avec leurs prix formatés ;
    - la section des boutiques vitrines est absente quand la liste est vide ;
    - les chiffres sont affichés.
- [ ] **Step 2: Lancer** `npm test`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(front): page d'accueil commerciale, inscription avec lien de boutique, connexion unique et mot de passe oublié`.

### Task 3: Vitrine d'une boutique, panier, commande et suivi

**Files:**
- Create: `src/pages/vitrine/{AccueilBoutique,Produits,FicheProduit,Panier,Commande,Confirmation,Suivi,Indisponible}.jsx`, `src/components/vitrine/{EnTeteBoutique,PiedBoutique,BoutonWhatsApp}.jsx`, `src/test/vitrine.{panier,commande,suivi,layout}.test.jsx`
- Modify: `src/layouts/VitrineLayout.jsx`. Les composants `ProductCard`, `CartItem`, `FilterSidebar` et `ReviewCard` sont adaptés aux nouvelles données sans changer leur rendu.

**Interfaces:**
- Consumes: le service `vitrine` (Task 1) et le slice `cart`.
- Produces: `VitrineLayout`.
  - Il charge `GET /api/vitrine/:slug` une fois et le fournit aux pages par un contexte (`useBoutique()`).
  - Il pose `style={{ '--couleur-boutique': couleur_principale }}` et utilise l'en-tête et le pied de la boutique, avec le bouton WhatsApp.
  - Une boutique indisponible affiche `Indisponible` pour toutes les pages, sauf `suivi`.
  - Un 404 affiche « Boutique introuvable ».
- Produces: les pages de la vitrine.
  - **Accueil de la boutique :** bannière, catégories, produits mis en avant, nouveautés.
  - **Produits :** filtres par catégorie, prix minimum et maximum, recherche, pagination. Les filtres sont synchronisés avec l'URL (`?categorie=&q=&prix_min=&prix_max=&page=`).
  - **Fiche produit :** images, caractéristiques, stock, avis paginés, « Ajouter au panier » (quantité limitée au stock).
  - **Panier :** le panier de ce slug.
  - **Commande** (spec §6.4) :
    - champs : nom, téléphone, ville, quartier, précisions, email facultatif (avec le texte « pour recevoir le suivi par email ») ;
    - mode de paiement choisi parmi les moyens actifs de la boutique ;
    - envoi de `articles: [{ produit_id, quantite }]` seulement.
    
    Gestion des erreurs : sur 409 `STOCK_INSUFFISANT`, la page affiche les articles concernés, ajuste le panier et ne vide rien d'autre ; les erreurs 400 s'affichent par champ.
  - **Confirmation :**
    - récapitulatif et numéro `CMD-XXXX` ;
    - instructions de paiement (par exemple « Envoyez 150 000 GNF par Orange Money au … en indiquant CMD-0042 ») ;
    - lien de suivi avec un bouton « Copier ».
    
    Le panier de ce slug est vidé seulement après le succès de la commande. La confirmation reçoit ses données par l'état de navigation ; sans état, elle renvoie vers l'accueil de la boutique.
  - **Suivi :** statut, historique horodaté et articles.
    - Si la commande est `livree`, un formulaire d'avis (note de 1 à 5 et commentaire) s'affiche pour chaque article qui n'a pas encore d'avis. Après l'envoi, le formulaire de cet article disparaît (Review Focus 5).
    - Le statut affiché est en français.

- [ ] **Step 1: Tests qui échouent.**
  - **Layout :**
    - la couleur `#123456` est posée dans `--couleur-boutique` ;
    - `afficher_mention: false` cache « Propulsé par ConakryMarket » ;
    - `disponible: false` affiche la page indisponible sur `/b/x/produits` mais pas sur `/b/x/suivi/j`.
  - **Panier et commande** (Review Focus 1) :
    - avec un panier `a` déjà rempli, une commande sur `/b/b/commande` n'envoie que les articles de `b` ;
    - après le succès, `panier:b` est vide et `panier:a` est intact ;
    - un 409 `STOCK_INSUFFISANT` n'efface pas le panier.
  - **Validation :** un 400 avec `erreurs: [{ champ: 'client.telephone' }]` s'affiche sous le téléphone.
  - **Confirmation :** les instructions contiennent le numéro Orange Money de la boutique et le montant formaté.
  - **Suivi :** une commande `livree` avec 2 articles, dont 1 déjà noté, affiche 1 formulaire, et 0 après l'envoi.
- [ ] **Step 2: Lancer** `npm test`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(front): vitrine par boutique, panier séparé, commande, confirmation et suivi avec avis`.

### Task 4: Dashboard marchand (layout, tableau de bord, produits, catégories)

**Files:**
- Create: `src/pages/dashboard/{TableauDeBord,Produits,ProduitFormulaire,Categories}.jsx`, `src/components/dashboard/{BarreLaterale,BandeauAlerte,PartagerLien,GuideDemarrage,TeleverseurImage}.jsx`, `src/test/dashboard.{layout,produits,categories}.test.jsx`
- Modify: `src/layouts/DashboardLayout.jsx`. Les pages `VendorDashboard`, `VendorProducts`, `NewProduct` et `EditProduct` servent de base visuelle (graphiques Chart.js réutilisés).

**Interfaces:**
- Produces: `DashboardLayout`.
  - **Chargement :** il appelle `marchand.lireBoutique()` au montage et à chaque changement de page.
  - **Bandeau d'alerte :** il l'affiche si `alerteJours` n'est pas `null` : « Votre abonnement se termine dans N jour(s) — Renouveler », avec un lien vers `/dashboard/abonnement`.
  - **Lien de la boutique :** le bouton « Copier / partager mon lien » (`navigator.clipboard`, plus `navigator.share` si disponible) donne `<origin>/b/<slug>`.
  - **Navigation :** une barre latérale mène aux pages du dashboard.
- Produces: `GuideDemarrage`. Il s'affiche sur le tableau de bord tant qu'il reste une étape à faire, et chaque étape est cochée selon les données :
  1. logo ;
  2. au moins une catégorie ;
  3. au moins un produit ;
  4. lien partagé, mémorisé dans `localStorage` au premier clic sur « Copier ».
- Produces: `TableauDeBord`. Il présente les statistiques de `GET /api/marchand/stats` avec les graphiques existants : chiffre d'affaires, commandes par statut, évolution sur 12 mois, ventes par ville et meilleurs produits. Un sélecteur `?mois` agit sur l'évolution.
- Produces: `Produits`. Liste paginée avec recherche, filtre par catégorie et filtre actif / inactif. Un badge « Masqué en vitrine » s'affiche quand `visible_en_vitrine` est faux, avec une infobulle sur la limite de la formule.
- Produces: `ProduitFormulaire`, pour créer ou modifier un produit.
  - **Champs :** nom, catégorie, prix, prix barré, stock, description, caractéristiques (liste éditable `{ nom, valeur }`), actif, mis en avant.
  - **Images :** jusqu'à 5. Elles sont téléversées par `POST /api/marchand/images`, et une réponse 503 `IMAGES_INDISPONIBLES` affiche « Téléversement indisponible, réessayez plus tard ».
  - **Erreurs :** les erreurs 400 s'affichent par champ, et un 409 `LIMITE_FORMULE` affiche le message avec un lien vers l'abonnement.
- Produces: `Categories`, pour créer, renommer, réordonner (champ `ordre`) et supprimer une catégorie. Un 409 à la suppression d'une catégorie utilisée affiche le message de l'API.

- [ ] **Step 1: Tests qui échouent.**
  - **Layout :** `alerteJours: 3` affiche le bandeau avec « 3 jours », et « Copier mon lien » écrit `http://localhost:3000/b/chez-fanta` dans le presse-papiers simulé.
  - **Guide de démarrage :** avec un logo et 0 catégorie, l'étape 1 est cochée et l'étape 2 ne l'est pas.
  - **Formulaire produit :**
    - un 400 avec `erreurs: [{ champ: 'prix' }]` s'affiche sous le prix (Review Focus 6) ;
    - un 409 `LIMITE_FORMULE` affiche le lien vers l'abonnement ;
    - les caractéristiques ajoutées sont envoyées sous la forme `[{ nom, valeur }]`.
  - **Catégories :** la suppression refusée par un 409 affiche le message, et la liste reste inchangée.
- [ ] **Step 2: Lancer** `npm test`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(front): dashboard marchand — tableau de bord, produits, catégories, lien à partager et guide de démarrage`.

### Task 5: Dashboard marchand (commandes, clients, avis, réglages, abonnement, profil)

**Files:**
- Create: `src/pages/dashboard/{Commandes,CommandeDetail,Clients,Avis,Reglages,Abonnement,Profil,Bloquee}.jsx`, `src/test/dashboard.{commandes,reglages,abonnement,profil}.test.jsx`
- Modify: les pages `VendorOrders`, `VendorAbonnement` et `Profile` servent de base visuelle.

**Interfaces:**
- Produces: les pages de commandes.
  - **`Commandes` :** liste filtrée par statut, recherche (numéro ou téléphone) et période, avec pagination et un badge pour les commandes « nouvelle ».
  - **`CommandeDetail` :** client, articles, total, historique et boutons de changement de statut.
    - Les boutons proposés suivent les transitions autorisées : vers l'avant avec sauts possibles ; `annulee` depuis tout statut sauf `livree` ; aucun bouton après `livree` ou `annulee`. Une annulation demande une confirmation.
    - L'envoi se fait avec `attendu` (statut affiché) et `silencieux: true`.
    - Sur 409 (`STATUT_CONFLIT` ou `TRANSITION_INVALIDE`) : la page recharge la commande et affiche « La commande a été modifiée entre-temps » (Review Focus 3).
- Produces: `Clients` (liste avec recherche : nom, téléphone, nombre de commandes, total des achats) et `Avis` (liste avec filtre, bouton masquer / afficher).
- Produces: `Reglages`, organisé en blocs.
  - **Informations :** nom, description, téléphone, WhatsApp, adresse, ville.
  - **Apparence :** logo, bannière, couleur principale (sélecteur et code hexadécimal).
  - **Lien :** changement de slug via `PATCH /boutique/slug`. Une confirmation obligatoire affiche « L'ancien lien /b/<ancien> cessera de fonctionner » (Review Focus 4). Ensuite, `boutiqueChargee` est mis à jour, et le bouton « Copier » donne le nouveau lien.
  - **Moyens de paiement :** espèces à la livraison, Orange Money, MTN MoMo, chacun activable avec son numéro, envoyés en un seul `PUT`.
- Produces: `Abonnement`, à partir de `GET /api/marchand/abonnement`.
  - **Situation :** statut, formule, échéance, jours restants.
  - **Demande en attente :** si elle existe, elle s'affiche à la place du formulaire.
  - **Formulaire de paiement :**
    - choix de la formule et de la durée, avec le montant calculé à l'écran à partir des prix reçus ;
    - instructions « Envoyez <montant> par Orange Money au <numéro de la plateforme> » ;
    - saisie de la référence ;
    - envoi via `POST /demandes`.
    
    Si `paiement.numero_orange_money` vaut `null`, la page affiche « Paiement momentanément indisponible » sans formulaire.
  - **Historique :** les demandes passées, avec `note_admin` comme motif de refus.
  - **Accès :** c'est la seule page du dashboard accessible pendant une suspension. Le layout y affiche un bandeau « Boutique suspendue ».
- Produces: `Bloquee`, qui affiche « Votre boutique est bloquée par ConakryMarket. Contactez le support pour en savoir plus. » (texte seul : aucun contact de support n'est configuré côté serveur en V1).
- Produces: `Profil`, pour modifier le nom, l'email et le téléphone, et changer le mot de passe. Après un changement de mot de passe, `jetonRenouvele(token)` est appelé et la session continue.

- [ ] **Step 1: Tests qui échouent.**
  - **Conflit de statut** (Review Focus 3) : un changement de statut reçoit un 409 `STATUT_CONFLIT` ; la page recharge la commande (le second `GET` est appelé) et affiche le statut renvoyé par ce rechargement.
  - **Boutons de statut :** une commande `livree` n'affiche aucun bouton ; une commande `nouvelle` affiche confirmée, payée, livrée et annulée.
  - **Changement de slug** (Review Focus 4) : sans confirmation, `PATCH /boutique/slug` n'est pas appelé ; après confirmation, il l'est, et « Copier » donne le nouveau lien.
  - **Abonnement :**
    - `numero_orange_money: null` → message d'indisponibilité, sans formulaire ;
    - une demande en attente → pas de formulaire ;
    - un refus → `note_admin` est affichée ;
    - Pro annuel → le montant affiché est `1 500 000 GNF`.
  - **Suspension** (Review Focus 2) : un 403 `BOUTIQUE_SUSPENDUE` sur `/dashboard/produits` mène à `/dashboard/abonnement`, et cette page se charge.
  - **Profil :** après un changement de mot de passe, `localStorage.token` contient le nouveau jeton.
- [ ] **Step 2: Lancer** `npm test`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(front): dashboard marchand — commandes, clients, avis, réglages, abonnement et profil`.

### Task 6: Espace admin plateforme

**Files:**
- Create: `src/pages/admin/{Statistiques,Boutiques,BoutiqueFiche,Paiements,Formules,Reglages,Emails,Profil}.jsx`, `src/test/admin.{boutiques,paiements,formules,reglages,emails}.test.jsx`
- Modify: `src/layouts/AdminLayout.jsx`. `AdminDashboard` et `AdminAbonnements` servent de base visuelle (animations et graphiques conservés).

**Interfaces:**
- Produces: les pages d'admin.
  - **`Statistiques` :** boutiques par statut, revenus et inscriptions sur 12 mois (graphiques existants), boutiques bientôt expirées (avec lien vers leur fiche), totaux, nombre de paiements en attente (lien).
  - **`Boutiques` :** filtres par statut (essai, active, alerte, suspendue, bloquée) et recherche, synchronisés avec l'URL, avec pagination. Chaque ligne a un lien « Ouvrir la vitrine » (`/b/<slug>`, nouvel onglet).
  - **`BoutiqueFiche` :** lecture seule, statistiques et 10 dernières demandes. Elle propose :
    - « Bloquer », avec une fenêtre qui demande un motif de 3 à 500 caractères ;
    - « Débloquer », avec une confirmation.
  - **`Paiements` :** onglets en attente, validés et refusés.
    - Un badge « Référence déjà utilisée » s'affiche si `reference_deja_utilisee` est vrai.
    - « Valider » propose une note facultative. « Refuser » exige un motif de 3 à 500 caractères.
    - Sur 409 `DEMANDE_DEJA_TRAITEE` : la liste est rechargée et le message s'affiche.
  - **`Formules` :** tableau, création et modification (prix, `max_produits` vide = illimité, options, ordre, actif). Un 409 (`DERNIERE_FORMULE_ACTIVE`, `FORMULE_EXISTANTE`) s'affiche avec le message de l'API.
  - **`Reglages` :** durée d'essai, seuil d'alerte, numéro Orange Money de la plateforme, boutiques vitrines (recherche de boutique, ajout, retrait et réordonnancement, 12 au plus).
  - **`Emails` :** liste filtrée par statut (échec par défaut), avec le bouton « Renvoyer ». Une ligne sensible n'a pas de bouton.
  - **`Profil` :** comme celui du marchand.

- [ ] **Step 1: Tests qui échouent.**
  - **Boutiques :** cliquer sur le filtre « Bloquée » met `?statut=bloquee` dans l'URL et appelle `admin.boutiques({ statut: 'bloquee', page: 1 })`.
  - **Blocage :** un motif de 2 caractères désactive le bouton « Bloquer » ; un motif valide appelle `bloquer(id, { motif })`.
  - **Paiements :**
    - le badge « Référence déjà utilisée » est affiché pour la ligne concernée ;
    - « Refuser » sans motif n'appelle pas l'API ;
    - un 409 `DEMANDE_DEJA_TRAITEE` recharge la liste.
  - **Formules :** `max_produits` laissé vide envoie `null`, et un 409 `DERNIERE_FORMULE_ACTIVE` affiche le message.
  - **Réglages :** une 13ᵉ boutique vitrine ne peut pas être ajoutée.
  - **Emails :** « Renvoyer » appelle l'API, puis la ligne disparaît de la liste des échecs.
- [ ] **Step 2: Lancer** `npm test`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.**
- [ ] **Step 4: Lancer** `npm test` et `npm run build`. Attendu : PASS.
- [ ] **Step 5: Commit** `feat(front): espace admin — statistiques, boutiques, paiements, formules, réglages et emails`.

### Task 7: Nettoyage, CI et vérification de bout en bout

**Files:**
- Delete: les pages et services de l'ancien modèle qui ne sont plus utilisés. Les candidats sont :
  - pages : `Catalogue`, `ProductDetail`, `Cart`, `Checkout`, `OrderHistory`, `OrderDetails`, `NewReview`, `Vendor*`, `NewProduct`, `EditProduct`, `Profile`, `admin/AdminUsers`, `admin/AdminProducts`, `admin/AdminOrders` ;
  - services : `abonnementService`, `commandes`, `dashboard`, `produits`, `avis`.
  
  On vérifie avec `grep` qu'aucun import ne subsiste.
- Modify: `.github/workflows/*.yml` (job frontend : `npm test` avant `npm run build`), `conakrymarket-frontend/.env.example`, `README.md` (section « Lancer en local » : base de test, backend, frontend)

- [ ] **Step 1:** Supprimer les fichiers morts, puis lancer `npm test` et `npm run build`. Attendu : PASS, sans import manquant.
- [ ] **Step 2:** Ajouter `npm test` au job frontend de la CI.
- [ ] **Step 3: Vérification manuelle dans le navigateur**, faite par le contrôleur. Préparation : backend sur une base locale migrée et remplie par `npm run db:seed`, puis `npm run dev` pour le backend et pour le frontend. Parcours à vérifier :
  1. inscription → dashboard → création d'une catégorie et d'un produit → « Copier mon lien » ;
  2. vitrine → panier → commande → confirmation → suivi ;
  3. dashboard → la commande passe à `livree` → avis déposé depuis le suivi ;
  4. connexion admin → paiements → statistiques → blocage d'une boutique → vitrine indisponible → déblocage.
  
  Noter chaque anomalie et la corriger, une correction par commit.
- [ ] **Step 4: Commit** `chore(front): suppression de l'ancien modèle, tests frontend en CI et guide de lancement local`.

---

## Fin du plan 7 — résultat attendu

- Les quatre espaces fonctionnent sur la nouvelle API, avec le design d'origine.
- La vitrine est légère, avec la couleur de la boutique, et chaque boutique a son propre panier.
- Le dashboard couvre la spec §6.6 : lien à partager, guide de démarrage, alerte et coupure d'abonnement.
- L'admin couvre la spec §6.7.
- `npm test` et `npm run build` passent dans le frontend, et la CI les exécute.

## Notes pour le plan 8

- Injection Open Graph pour `GET /b/:slug*` : le backend sert l'`index.html` construit, avec le titre, la description et l'image de la boutique.
- Le seed de démonstration doit couvrir les parcours de la Task 7 : 1 admin, 3 boutiques avec produits, commandes à divers statuts et avis, et `boutiques_vitrines` rempli.
- Le déploiement Render sert le frontend construit (au moins `/b/*`) depuis le backend, ou par un proxy équivalent.

## Ajouts après la relecture finale du plan 7

**Écarts au texte du plan (le contrat du backend a primé) :**
- **Champs en erreur :** `erreursParChamp` retire le préfixe `body.`, `query.` ou `params.` que le backend ajoute aux champs en erreur.
- **Montants :** `formatPrice` sépare les milliers par une espace ordinaire.
- **Changement de statut d'une commande :** il n'envoie que `{ statut }`, car le backend refuse tout autre champ (`attendu` n'existe pas). Un 409 recharge la commande. Un onglet resté ouvert peut donc encore faire avancer une commande sans avertissement, tant que la transition reste valide.
- **Fonctions absentes du backend :**
  - pas de filtre par période sur les commandes ;
  - email en lecture seule dans le profil ;
  - le refus d'un paiement utilise le champ `note`.
- **Codes d'erreur :**
  - à l'inscription, un slug pris donne `SLUG_INDISPONIBLE` ; dans les réglages de la boutique, il donne `SLUG_PRIS` ;
  - `LIMITE_FORMULE` répond 403 ;
  - supprimer une catégorie utilisée ne renvoie pas d'erreur : ses produits sont détachés.
- **Emails sensibles :** la liste admin des emails renvoie maintenant `sensible`, et « Renvoyer » est masqué sur ces lignes.
- **Ajouts issus de la relecture finale :**
  - badge du nombre de nouvelles commandes dans la barre latérale ;
  - une redirection après un 403 utilise `location.replace` ;
  - une erreur de chargement de la boutique propose de réessayer ;
  - les graphiques commencent à zéro ;
  - message de remerciement après l'envoi des avis ;
  - `VITE_API_URL` est lu depuis `.env` grâce à `loadEnv`.
- **Vérification dans le navigateur :** les quatre parcours de la Task 7 sont passés en local.

**Reste connu (non bloquant) :** une connexion avec un mauvais mot de passe, alors qu'une session est déjà enregistrée, efface cette session. Le jeton est envoyé aussi sur `/auth/connexion`.

**Pour le plan 8 :**
- **Open Graph et hébergement :** injection Open Graph pour `/b/*`, et frontend construit servi depuis la même origine que `/api`.
- **Seed de démonstration :** boutiques, produits, commandes, avis, et `boutiques_vitrines` rempli.
- **Bundle :** charger les pages plateforme à la demande et sortir framer-motion du chemin de la vitrine (le chunk d'entrée fait environ 506 kB, 156 kB compressé).
- **Backend, ajouts envisageables :**
  - `attendu` facultatif sur le changement de statut ;
  - filtre par période sur les commandes ;
  - changement d'email dans le profil ;
  - noms des boutiques vitrines dans les réglages admin, pour supprimer les appels un par un.
- **Accessibilité :** piège de focus et touche Échap dans les fenêtres, `prefers-reduced-motion`, fenêtres stylées à la place de `window.confirm`.
- **Libellés :** types de notification en français dans la page Emails.
- **Session :** ne pas envoyer le jeton sur `/auth/connexion`.
