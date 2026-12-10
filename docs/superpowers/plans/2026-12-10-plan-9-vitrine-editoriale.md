# Plan 9 — Vitrines au style éditorial — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner à toutes les vitrines `/b/<slug>` un style éditorial haut de gamme (serif, grande bannière, onglets mobiles, « Commander en trois gestes ») en gardant la couleur, le logo, la bannière et les produits de chaque boutique.

**Architecture:** Habillage seulement, dans `conakrymarket-frontend` : polices Google Fonts, une famille Tailwind dédiée appliquée sous `[data-vitrine]`, une variable `--texte-sur-boutique` calculée pour le contraste, de nouveaux composants d'en-tête / onglets / trois gestes, puis harmonisation des pages existantes. Aucun changement de backend, de base, d'API ni du tableau de bord.

**Tech Stack:** React 18, Vite 5, Tailwind 3, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-10-vitrine-style-editorial-design.md`

## Global Constraints

- Branche `refonte/multi-boutiques`, un commit par tâche, arbre propre en fin de tâche ; pas de push ni de merge.
- Frontend seulement : aucun fichier de `conakrymarket-backend/` ne change.
- Polices : `Bodoni Moda` (titres vitrine) et `Instrument Sans` (texte vitrine), chargées dans le lien Google Fonts existant de `index.html` ; la plateforme, le tableau de bord et l'admin gardent `Inter`.
- CSP inchangée : polices via `fonts.googleapis.com` / `fonts.gstatic.com`, images via Cloudinary, Unsplash ou fichiers locaux.
- Pas de `framer-motion` dans le chemin vitrine ; `npm run verifier:bundle` reste vert (chunk d'entrée < 250 kB).
- Le bloc `<!--og:debut-->…<!--og:fin-->` de `index.html` reste intact.
- On reprend un style, jamais le nom, les textes ou les photos du site de référence.
- Textes en français ; tous les tests frontend existants restent verts (adapter un test seulement quand un libellé change volontairement, en le disant dans le rapport).

## Review Focus

1. Boutique à couleur claire (ex. `#FFD43B`) : le texte posé sur la couleur (boutons, onglet actif, badge) reste lisible → `--texte-sur-boutique` vaut un sombre.
2. Boutique sans bannière, sans logo, sans description, sans WhatsApp : bannière en dégradé de la couleur, en-tête sans logo, onglets sans WhatsApp (3 onglets), aucun trou visuel.
3. Nom de boutique long sur téléphone : en-tête sur une ligne, tronqué, pas de débordement horizontal.
4. Sur téléphone, la barre d'onglets fixe ne masque ni le pied de page ni les boutons d'action (Ajouter au panier, Commander) : marge basse réservée.
5. Le compteur du panier est le même dans l'en-tête (ordinateur) et dans l'onglet Panier (téléphone), et suit l'ajout d'un article.

---

### Task 1: Fondations, en-tête, onglets mobiles, pied de page

**Files:**
- Modify: `conakrymarket-frontend/index.html` (lien Google Fonts), `tailwind.config.js` (familles), `src/index.css`, `src/layouts/VitrineLayout.jsx`, `src/components/vitrine/EnTeteBoutique.jsx`, `src/components/vitrine/BoutonWhatsApp.jsx`, `src/components/vitrine/PiedBoutique.jsx`
- Create: `src/components/vitrine/OngletsVitrine.jsx`, `src/utils/contraste.js`
- Test: `src/test/vitrine.layout.test.jsx`, `src/test/utils.test.js`

**Interfaces:**
- Produces: `texteSurCouleur(hex: string) => '#FFFFFF' | '#1C1917'` (luminance relative WCAG ; sombre si la luminance de la couleur > 0.3 ; entrée invalide → `'#FFFFFF'`) ; variable CSS `--texte-sur-boutique` posée par `VitrineLayout` à côté de `--couleur-boutique` ; classes utilitaires `.text-sur-boutique` dans `index.css` ; familles Tailwind `font-titre-vitrine` (Bodoni Moda, Georgia, serif) et `font-vitrine` (Instrument Sans, system-ui, sans-serif) ; `OngletsVitrine({ slug, whatsapp, nomBoutique })` ; `versInternational` exporté depuis `BoutonWhatsApp.jsx` pour réutilisation.

- [ ] **Step 1: Write the failing tests**
  - `utils.test.js` : `texteSurCouleur('#FFD43B')` → `'#1C1917'` ; `texteSurCouleur('#1971C2')` → `'#FFFFFF'` ; `texteSurCouleur('#F59F00')` → `'#1C1917'` ; `texteSurCouleur('#fff')` (forme courte) → `'#1C1917'` ; `texteSurCouleur('rouge')` → `'#FFFFFF'`.
  - `vitrine.layout.test.jsx` :
    - `pose --texte-sur-boutique sombre pour une couleur claire` (couleur `#FFD43B` → style du conteneur `[data-vitrine]` contient `--texte-sur-boutique: #1C1917`).
    - `onglets mobiles : Accueil, Produits, Panier et WhatsApp` (rôle `navigation` nommé « Navigation de la boutique », liens vers `/b/<slug>`, `/b/<slug>/produits`, `/b/<slug>/panier`, et un lien `wa.me/224…`).
    - `onglets sans WhatsApp quand la boutique n'a pas de numéro` (3 liens).
    - `le compteur du panier apparaît dans l'en-tête et dans l'onglet Panier` (panier `panier:<slug>` pré-rempli avec 2 articles → deux badges « 2 »).
    - `le nom de la boutique est le titre de l'en-tête` (lien vers `/b/<slug>` contenant le nom, classe `font-titre-vitrine`).

- [ ] **Step 2: Run them to verify they fail**
  Run: `npm test -- src/test/utils.test.js src/test/vitrine.layout.test.jsx`
  Expected: FAIL (module `contraste` absent, navigation absente).

- [ ] **Step 3: Implement**
  - `index.html` : ajouter `Bodoni+Moda:opsz,wght@6..96,400..700` et `Instrument+Sans:wght@400;500;600` au même lien `css2` qu'Inter.
  - `VitrineLayout` : `font-vitrine` sur le conteneur `[data-vitrine]`, `--texte-sur-boutique`, marge basse sur téléphone (`pb-20 md:pb-0`) pour la barre d'onglets ; rendre `OngletsVitrine`.
  - `EnTeteBoutique` : téléphone → nom centré seul (logo rond à gauche du nom s'il existe), tronqué ; ordinateur → nom centré, liens Produits et Panier (compteur) à droite ; titre en `font-titre-vitrine`.
  - `OngletsVitrine` : fixe en bas, `md:hidden`, fond blanc, bordure haute fine ; icônes `react-icons/fi` + libellé ; onglet actif (route courante) en `text-boutique` ; compteur sur Panier ; WhatsApp ouvre `wa.me` comme `BoutonWhatsApp`.
  - `BoutonWhatsApp` : masqué sur téléphone (`hidden md:flex`).
  - `PiedBoutique` : fond sombre conservé, nom en `font-titre-vitrine`, espacements plus aérés ; mêmes informations et même mention.

- [ ] **Step 4: Run tests, then the full frontend suite, build and bundle check**
  Run: `npm test` puis `npm run build` puis `npm run verifier:bundle`
  Expected: PASS, build OK, bundle OK.

- [ ] **Step 5: Commit**
  `git commit -m "feat(vitrine): polices éditoriales, contraste sur la couleur de la boutique, en-tête centré et onglets mobiles"`

---

### Task 2: Accueil de la boutique et cartes produit

**Files:**
- Modify: `src/pages/vitrine/AccueilBoutique.jsx`, `src/components/ProductCard.jsx`
- Create: `src/components/vitrine/TroisGestes.jsx`
- Test: `src/test/vitrine.catalogue.test.jsx` (accueil), `src/test/productCard.test.jsx`

**Interfaces:**
- Consumes: `font-titre-vitrine`, `font-vitrine`, `.text-sur-boutique`, `libelleMoyen(type)` de `InstructionsPaiement.jsx`, `useBoutique()` qui expose `boutique` et `moyens_paiement` (`[{ type, numero }]`).
- Produces: `TroisGestes({ moyens, whatsapp })`.

- [ ] **Step 1: Write the failing tests**
  - Accueil : `bannière : image de la boutique avec voile, titre et bouton « Voir la collection »` (lien vers `/b/<slug>/produits`) ; `bannière sans image : dégradé de la couleur de la boutique` (pas d'`backgroundImage` url, classe `bg-boutique` ou style `linear-gradient`) ; `sections « La sélection » et « Nouveautés »` (titres de niveau 2) ; `« Commander en trois gestes » liste les moyens de paiement de la boutique` (avec `moyens_paiement` = Orange Money + espèces → les deux libellés affichés) ; `sans WhatsApp, l'étape 2 ne mentionne pas WhatsApp`.
  - `ProductCard` : `le nom du produit est en font-titre-vitrine` ; les tests existants (prix, ajout, image de remplacement) restent verts.

- [ ] **Step 2: Run them to verify they fail**
  Run: `npm test -- src/test/vitrine.catalogue.test.jsx src/test/productCard.test.jsx`
  Expected: FAIL sur les nouveaux libellés.

- [ ] **Step 3: Implement**
  - Bannière pleine largeur, haute sur téléphone (≈ 70 % de l'écran) et sur ordinateur (≈ 520 px) ; image de la boutique (`imageOptimisee(…, 1600)`) sous un voile dégradé sombre en bas ; sinon dégradé de `--couleur-boutique` vers une version assombrie ; titre = description si elle existe, sinon le nom ; texte blanc ; bouton blanc arrondi « Voir la collection ».
  - Catégories : rangée défilante horizontalement sur téléphone, sans barre de défilement visible ; pastilles fines.
  - « La sélection » (mis en avant) puis « Nouveautés » avec « Tout voir » ; titres serif ; grilles aérées.
  - `TroisGestes` : 1. Choisissez — « Ajoutez vos articles au panier, sans créer de compte. » ; 2. Confirmez — « Votre commande arrive directement à la boutique » + « , qui vous répond sur WhatsApp. » seulement si `whatsapp` ; 3. Payez — libellés `libelleMoyen` des moyens, joints par « · ».
  - `ProductCard` : image en ratio 4:5 aux coins doux, nom en `font-titre-vitrine`, prix discret, bouton d'ajout sobre aux couleurs de la boutique (`bg-boutique text-sur-boutique`), survol CSS ; garder la garde d'image de remplacement.

- [ ] **Step 4: Run tests, the full suite, build and bundle check**
  Run: `npm test`, `npm run build`, `npm run verifier:bundle` — Expected: PASS.

- [ ] **Step 5: Commit**
  `git commit -m "feat(vitrine): accueil éditorial, cartes produit et « Commander en trois gestes »"`

---

### Task 3: Harmonisation des autres pages de la vitrine

**Files:**
- Modify: `src/pages/vitrine/{Produits,FicheProduit,Panier,Commande,Confirmation,Suivi,Indisponible}.jsx`, `src/components/CartItem.jsx`
- Test: `src/test/vitrine.{catalogue,panier,commande,suivi}.test.jsx` (restent verts ; un test par page : le titre de niveau 1 porte `font-titre-vitrine`)

**Interfaces:**
- Consumes: mêmes classes que les tâches 1–2.

- [ ] **Step 1: Write the failing tests** — pour Produits, Fiche produit, Panier, Commande, Confirmation et Suivi : `le titre principal est en font-titre-vitrine` ; Fiche produit : `le bouton d'ajout utilise la couleur de la boutique et text-sur-boutique`.
- [ ] **Step 2: Run them to verify they fail** — `npm test -- src/test/vitrine.catalogue.test.jsx src/test/vitrine.panier.test.jsx src/test/vitrine.commande.test.jsx src/test/vitrine.suivi.test.jsx` → FAIL sur les nouvelles assertions.
- [ ] **Step 3: Implement** — titres serif, boutons principaux `bg-boutique text-sur-boutique` arrondis, cartes blanches aérées sur fond clair, champs de formulaire aux coins doux ; aucun changement de logique, de libellé de champ, de validation ni d'appel d'API. Fiche produit sur téléphone : le bouton d'ajout reste visible au-dessus de la barre d'onglets.
- [ ] **Step 4: Run** `npm test`, `npm run build`, `npm run verifier:bundle` — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(vitrine): pages produits, panier, commande et suivi au style éditorial"`

---

### Vérification finale (contrôleur)

Reconstruire le frontend, lancer le backend local (`conakry_dev` avec la démo), et parcourir dans le navigateur, en largeur téléphone (375 px) puis ordinateur : accueil, produits, fiche, panier, commande, confirmation, suivi pour `mode-fanta`, `tech-kaloum` et `marche-madina` ; vérifier les 5 points du Review Focus et l'absence d'erreur console.

## Ajouts après la relecture finale du plan 9

Commits : 5401329 et 1fc8cea (fondations, onglets), 8e56f5b et bf42817 (accueil, cartes), d9a01b3 (autres pages), 357e8ad (relecture finale), 8c7fd14 (images de démo).

Corrections de la relecture finale :
- Le texte écrit dans la couleur de la boutique sur fond clair utilise `--couleur-boutique-texte`, assombrie jusqu'à un contraste de 4,5:1 sur le fond crème (une boutique jaune reste lisible).
- Le texte posé sur la couleur de la boutique prend, entre blanc et `#1C1917`, celui qui contraste le plus.
- Totaux du panier jamais coupés au milieu d'un nombre ; marges de zone sûre sur tout le site (`viewport-fit=cover`) ; filtres et avatars d'avis aux couleurs de la boutique ; voile des filtres au-dessus des onglets ; `aria-current` et nombre d'articles annoncé sur Panier ; focus des champs plus visible ; pied de page sombre jusqu'en bas sous les onglets ; titre de bannière limité à 4 lignes.
- Données de démo (seul changement côté backend du plan) : les images du smartphone et du casque de Tech Kaloum étaient inversées.

Décisions prises pendant l'exécution :
- Onglet actif : texte sombre et trait de la couleur de la boutique, lisible sur toute couleur.
- Cartes produit : note moyenne discrète gardée quand elle existe ; badge de catégorie et ville retirés.
- Bannière sans image : couleur unie de la boutique sous le dégradé (navigateurs sans `color-mix`).
- Le serveur garde `index.html` en mémoire : redémarrer le backend après une reconstruction du frontend.

Point laissé en l'état :
- Téléphone à encoche tenu à l'horizontale : le tiroir des filtres et le bouton WhatsApp ne tiennent pas compte de l'encoche, et une fine bande de fond apparaît à côté de l'en-tête.
