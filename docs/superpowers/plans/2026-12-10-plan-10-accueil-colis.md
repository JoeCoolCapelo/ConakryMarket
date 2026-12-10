# Accueil publique — colis emballé au défilement — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer l'ouverture de la page d'accueil publique par une scène illustrée où trois produits s'éclatent, légendés, puis tombent dans un carton qui se ferme et reçoit l'étiquette ConakryMarket, au fil du défilement.

**Architecture:** Un composant `ColisAnime` (section haute ~300 vh, scène `sticky` plein écran) pilote des SVG en ligne avec `useScroll` / `useTransform` de framer-motion. Un petit hook `useMouvementReduit` bascule vers une version fixe. `Home.jsx` remplace sa `<section>` hero par ce composant ; le reste de la page ne change pas.

**Tech Stack:** React 18, framer-motion 12 (déjà installé), Tailwind 3, Vitest + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-10-accueil-colis-anime-design.md`

## Global Constraints

- Aucune nouvelle dépendance ; `npm run verifier:bundle` doit rester « OK ».
- Le h1 garde exactement le texte « Créez votre boutique en ligne en 5 minutes » et reste visible à l'arrivée sur la page (pas d'opacité 0 au départ).
- Bouton « Créer ma boutique » → `/inscription` et lien « Comment ça marche » → `#comment-ca-marche`, visibles à l'arrivée.
- Légendes exactes : « Votre catalogue en ligne » (robe en wax), « Commandes sur WhatsApp » (téléphone), « Paiement Orange Money ou à la livraison » (sac de riz). Ce sont du vrai texte ; les SVG sont `aria-hidden="true"`.
- Fin de scène : étiquette « ConakryMarket » et tampon « Livré à Conakry » ; le bouton « Créer ma boutique » réapparaît.
- Phases (progression du défilement de la section, 0 → 1) : ouverture 0–0,15 ; éclaté 0,15–0,45 ; mise en boîte 0,45–0,75 ; fermeture (rabats + adhésif) 0,75–0,90 ; prêt à livrer 0,90–1.
- Couleurs : carton kraft (#C8A27A / #A67C52 pour les ombres), orange `primary` #EA580C, vert `secondary` #047857, fond sombre `bg-gray-900`.
- Mouvement réduit (`prefers-reduced-motion: reduce`) : aucune scène `sticky`, aucune animation ; hero simple (titre, phrase, boutons), colis fermé étiqueté, légendes en `<ul>`.
- Mobile 375 px : même déroulé, légendes sous les produits ; hauteur de scène `100svh`.
- Interface et commentaires en français, comme le reste du code.
- Ne jamais lancer le serveur Vite (son proxy vise la production).

## Review Focus

- Défilement rapide ou saut direct (ancre `#tarifs`, touche Fin) : la scène doit être dans un état cohérent sans à-coup bloquant ; les valeurs viennent toutes de la progression, aucun état React par image.
- Téléphone en paysage / petite hauteur (≈ 360 px) : titre, phrase et boutons doivent tenir sans être coupés au départ.
- Lecteur d'écran : les légendes ne doivent pas être annoncées deux fois (une seule copie dans le DOM par mode).
- Mouvement réduit activé après le chargement : le hook doit écouter le changement de la media query.
- jsdom sans `matchMedia` : le hook renvoie `false` sans planter.

---

### Task 1: Composant `ColisAnime` et hook `useMouvementReduit`

**Files:**
- Create: `conakrymarket-frontend/src/hooks/useMouvementReduit.js`
- Create: `conakrymarket-frontend/src/components/accueil/ColisAnime.jsx`
- Test: `conakrymarket-frontend/src/test/colisAnime.test.jsx`

**Interfaces:**
- Produces: `useMouvementReduit(): boolean` — lit `window.matchMedia('(prefers-reduced-motion: reduce)')` à chaque montage, écoute `change`, renvoie `false` si `matchMedia` n'existe pas. (Ne pas utiliser `useReducedMotion` de framer-motion : il met la valeur en cache pour toute la page, ce qui empêche de tester les deux modes dans un même fichier.)
- Produces: `export default function ColisAnime()` — sans props ; rend une `<section data-testid="colis-anime">` contenant le h1, la phrase d'accroche actuelle de `Home.jsx`, les deux boutons, les SVG et les légendes. En mode animé, la scène est un élément `data-testid="scene-colis"` en `sticky top-0 h-[100svh]`.
- Produces: `export const LEGENDES_COLIS` — tableau des trois légendes exactes (dans l'ordre robe, téléphone, riz).

- [ ] **Step 1: Write the failing tests** dans `src/test/colisAnime.test.jsx` (monter dans `MemoryRouter`) :

```jsx
const simulerMouvementReduit = (reduit) => vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
  matches: reduit, addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));

it('affiche le titre, la phrase et les deux boutons dès l\'arrivée', () => {
  simulerMouvementReduit(false); monter();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Créez votre boutique en ligne en 5 minutes');
  expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })[0]).toHaveAttribute('href', '/inscription');
  expect(screen.getByRole('link', { name: /Comment ça marche/ })).toHaveAttribute('href', '#comment-ca-marche');
});

it('mode animé : scène collée et une seule copie de chaque légende', () => {
  simulerMouvementReduit(false); monter();
  expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
  for (const l of LEGENDES_COLIS) expect(screen.getAllByText(l)).toHaveLength(1);
  expect(screen.getByText('ConakryMarket')).toBeInTheDocument();
  expect(screen.getByText('Livré à Conakry')).toBeInTheDocument();
});

it('mouvement réduit : pas de scène collée, légendes en liste', () => {
  simulerMouvementReduit(true); monter();
  expect(screen.queryByTestId('scene-colis')).toBeNull();
  const items = within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent);
  expect(items).toEqual(LEGENDES_COLIS);
});

it('sans matchMedia : mode animé sans erreur', () => {
  vi.stubGlobal('matchMedia', undefined); monter();
  expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
});

it('les illustrations sont masquées aux lecteurs d\'écran', () => {
  simulerMouvementReduit(false); monter();
  for (const svg of document.querySelectorAll('svg')) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
});
```

`afterEach(() => vi.unstubAllGlobals())`.

- [ ] **Step 2: Run to verify they fail** — `npx vitest run src/test/colisAnime.test.jsx` → FAIL (module introuvable).

- [ ] **Step 3: Implement `useMouvementReduit` then `ColisAnime`.** `useScroll({ target: refSection, offset: ['start start', 'end end'] })` ; chaque position/rotation/opacité via `useTransform(scrollYProgress, [bornes de phase], [valeurs])` sur des `motion.g` / `motion.div`. Produits dessinés en SVG simples (robe wax à motifs orange/vert, téléphone, sac de riz avec étiquette). Carton : face avant, deux rabats (rotation `scaleY`/`rotateX` simulée en SVG), bande d'adhésif (largeur 0 → 100 %), étiquette blanche « ConakryMarket » et tampon vert « Livré à Conakry ». Le bloc titre/boutons part de l'opacité 1 et s'efface vers le haut pendant l'éclaté ; un bouton « Créer ma boutique » réapparaît en phase finale (même lien `/inscription`, il sera donc compté dans `getAllByRole`). Légendes : sur mobile sous chaque produit, sur `md:` à côté.

- [ ] **Step 4: Run tests** — `npx vitest run src/test/colisAnime.test.jsx` → PASS.

- [ ] **Step 5: Commit** — `feat(accueil): colis animé au défilement (composant et mouvement réduit)`.

### Task 2: Brancher `ColisAnime` dans la page d'accueil

**Files:**
- Modify: `conakrymarket-frontend/src/pages/Home.jsx` (section hero, lignes ~108-170)
- Test: `conakrymarket-frontend/src/test/accueil.test.jsx`

**Interfaces:**
- Consumes: `ColisAnime` (Task 1), `LEGENDES_COLIS`.

- [ ] **Step 1: Write the failing test** dans `accueil.test.jsx` :

```jsx
it('ouvre sur le colis animé avec ses trois légendes', async () => {
  reponses(); monter();
  expect(screen.getByTestId('colis-anime')).toBeInTheDocument();
  for (const l of LEGENDES_COLIS) expect(screen.getByText(l)).toBeInTheDocument();
  await screen.findByText('Pro');
});
```

- [ ] **Step 2: Run** — `npx vitest run src/test/accueil.test.jsx` → ce test FAIL.

- [ ] **Step 3: Remplacer** la `<section>` hero (image Unsplash floutée, formes animées, bloc titre/boutons) par `<ColisAnime />`. Retirer les imports devenus inutiles. La section « Avantages » qui suit garde son `-mt-10 rounded-t-3xl` (vérifier que le raccord reste propre sous le fond sombre).

- [ ] **Step 4: Run** — `npx vitest run` (toute la suite, 29+ fichiers verts), `npm run build`, `npm run verifier:bundle` → OK.

- [ ] **Step 5: Commit** — `feat(accueil): la page d'accueil s'ouvre sur le colis animé`.

---

## Révision 3D (Tasks 3-4)

Voir « Révision — passage en vraie 3D » dans la spec. Contraintes ajoutées / modifiées :
- La contrainte « aucune nouvelle dépendance » est remplacée par : **seule `three` est ajoutée** (dépendance de production). `npm run verifier:bundle` doit rester OK **et** vérifier que ni l'entrée ni VitrineLayout n'importent statiquement le chunk qui contient Three.js.
- Aucun état React par image : la scène se met à jour depuis la progression du défilement (MotionValue `scrollYProgress`) via `on('change')`, et ne rend une image que si la progression ou la taille change.
- Densité de pixels plafonnée à `Math.min(devicePixelRatio, 2)` ; rendu suspendu quand la section n'est pas à l'écran ; ressources (géométries, matériaux, textures, renderer) libérées au démontage.
- Textures dessinées en `<canvas>` (kraft, wax, écran du téléphone, étiquette du riz, étiquette ConakryMarket, tampon) — aucune image externe à télécharger.

### Task 3: Scène 3D du colis (état pur + construction Three.js)

**Files:**
- Modify: `conakrymarket-frontend/package.json` (ajout `three`)
- Create: `conakrymarket-frontend/src/three/etatColis.js`
- Create: `conakrymarket-frontend/src/three/sceneColis.js`
- Modify: `conakrymarket-frontend/scripts/verifierBundle.js`
- Test: `conakrymarket-frontend/src/test/etatColis.test.js`

**Interfaces:**
- Produces: `etatColis(p: number) => { produits: [{ cle: 'pagnes'|'telephone'|'riz', x, y, z, rotY, rotZ, echelle, dansCarton: boolean }], rabats: [a0, a1, a2, a3] /* radians, 0 = ouvert à plat vers l'extérieur, Math.PI/2*… fermé selon l'axe propre à chaque rabat, normalisés en 0..1 : 0 ouvert, 1 fermé */, adhesif: 0..1, etiquette: 0..1, tampon: 0..1, camera: { angle, hauteur, distance } }`. Pure, sans Three.js ; `p` borné à [0, 1]. Ordre des produits : pagnes, téléphone, riz (mêmes légendes que `LEGENDES_COLIS`, la légende de la robe devient celle des pagnes).
- Produces: `creerSceneColis(canvas: HTMLCanvasElement) => { maj(p: number): void, redimensionner(largeur: number, hauteur: number): void, positionsEcran(): Array<{ x: number, y: number }> /* centre projeté de chaque produit, en px CSS dans le canvas */, detruire(): void }`.

- [ ] **Step 1: Tests de `etatColis`** (`src/test/etatColis.test.js`) :
  - `p=0` : les trois produits au-dessus du carton (y > hauteur du carton), groupés (|x| < 1,5), aucun `dansCarton`, rabats tous à 0, adhésif/étiquette/tampon à 0.
  - `p=0,3` : produits écartés (x croissants, écart entre extrêmes ≥ 3), toujours hors carton.
  - `p=0,75` : les trois `dansCarton`, rabats encore 0.
  - `p=0,9` : rabats tous à 1 ; adhésif à 1.
  - `p=1` : étiquette et tampon à 1.
  - Monotonie : rabats et adhésif ne décroissent jamais quand p augmente (pas de 0,01).
  - Bornage : `etatColis(-1)` égale `etatColis(0)` et `etatColis(2)` égale `etatColis(1)`.
  - Chute échelonnée : à `p=0,6`, au moins un produit `dansCarton` et au moins un hors carton.
- [ ] **Step 2: RED** — `npx vitest run src/test/etatColis.test.js`.
- [ ] **Step 3: Implémenter `etatColis`**, puis **`sceneColis.js`** : `WebGLRenderer({ canvas, antialias: true, alpha: true })`, ombres `PCFSoftShadowMap`, lumière hémisphérique + directionnelle chaude qui projette les ombres, sol `ShadowMaterial` invisible qui reçoit l'ombre. Carton : fond + 4 parois en boîtes fines, texture kraft (canvas : bruit + fibres), 4 rabats sur pivots (`Group` placé sur l'arête). Adhésif : boîte fine beige translucide mise à l'échelle sur x selon `adhesif`. Étiquette (canvas : « ConakryMarket », code-barres) et tampon vert « Livré à Conakry » posés sur le dessus, opacité selon `etiquette`/`tampon`. Produits : téléphone (boîte arrondie sombre + écran canvas avec bulles de discussion vertes), sac de riz (géométrie `LatheGeometry` légèrement écrasée, toile beige, étiquette canvas « Riz »), pagnes (3 boîtes plates empilées, textures wax canvas orange #EA580C / vert #047857). Caméra perspective dont l'angle/hauteur/distance viennent de `etatColis(p).camera`, cadrée pour que le carton occupe environ la moitié de la hauteur, centré, sur 375×812 comme sur 1280×800 (distance adaptée au rapport largeur/hauteur dans `redimensionner`). `maj` ne fait qu'appliquer l'état puis `renderer.render`.
- [ ] **Step 4: `verifierBundle.js`** : ajouter l'échec si l'entrée ou VitrineLayout importent statiquement un chunk contenant Three.js (repérer le chunk par une chaîne propre à Three, p. ex. `WebGLRenderer`).
- [ ] **Step 5: GREEN** — `npx vitest run src/test/etatColis.test.js` puis `npx vitest run`, `npm run build`, `npm run verifier:bundle`.
- [ ] **Step 6: Commit** — `feat(accueil): scène 3D du colis (état pur et construction Three.js)`.

### Task 4: Brancher la 3D dans `ColisAnime`, version dessinée en secours

**Files:**
- Create: `conakrymarket-frontend/src/components/accueil/Scene3DColis.jsx`
- Create: `conakrymarket-frontend/src/utils/webgl.js`
- Modify: `conakrymarket-frontend/src/components/accueil/ColisAnime.jsx`
- Modify: `conakrymarket-frontend/src/pages/Home.jsx` (raccord avec « Avantages » seulement)
- Test: `conakrymarket-frontend/src/test/colisAnime.test.jsx`

**Interfaces:**
- Consumes: `creerSceneColis`, `etatColis` (Task 3), `useMouvementReduit`, `LEGENDES_COLIS`.
- Produces: `webglDisponible(): boolean` (crée un canvas, essaie `webgl2` puis `webgl`, renvoie false sur exception ou absence).
- Produces: `Scene3DColis({ progression, legendesRefs })` (export default) — monte un `<canvas aria-hidden="true" data-testid="canvas-colis">` plein écran dans la scène collée, appelle `creerSceneColis`, s'abonne à `progression.on('change')`, au redimensionnement (ResizeObserver) et place les légendes (éléments DOM reçus par `legendesRefs`) via `style.transform` à partir de `positionsEcran()`, sans état React.

- [ ] **Step 1: Tests** (dans `colisAnime.test.jsx`) :
  - sans WebGL (`webglDisponible` simulé à false) : la version dessinée est rendue (au moins un `svg`), pas de `canvas-colis`.
  - avec WebGL simulé à true et `Scene3DColis` simulé par un composant factice : après chargement, `canvas-colis` (factice) est présent et les SVG de la version dessinée ne le sont plus ; les trois légendes restent en une seule copie.
  - mouvement réduit : ni canvas ni scène collée (inchangé).
  - le bouton final « Créer ma boutique » a une opacité qui atteint 1 en fin de course : tester via la fonction de correspondance exportée (p. ex. `export const opaciteBoutonFinal = (p) => …`) : `opaciteBoutonFinal(1) === 1`, `opaciteBoutonFinal(0.85) === 0`.
- [ ] **Step 2: RED**.
- [ ] **Step 3: Implémenter** : `React.lazy(() => import('./Scene3DColis'))` dans `ColisAnime`, `Suspense` avec la version dessinée en `fallback` ; 3D seulement si `!mouvementReduit && webglDisponible()`. Légendes : en 3D, placées près de leur produit pendant l'éclaté ; à 375 px, aucune ne déborde de l'écran ni n'en chevauche une autre (largeur max ~42 vw, centrées sous le produit, retour à la ligne). Corriger le bouton final (V4 : son opacité doit atteindre 1 en fin de course — la course de `scrollYProgress` avec `offset ['start start','end end']` atteint 1 exactement en fin de section). Titre : il disparaît avant que les produits ne s'écartent (V6). Raccord : la section « Avantages » ne recouvre plus la scène collée (retirer son `-mt-10` ou réserver l'espace en bas de la section du colis).
- [ ] **Step 4: GREEN** — tests ciblés puis suite complète, `npm run build`, `npm run verifier:bundle`.
- [ ] **Step 5: Commit** — `feat(accueil): colis en 3D, version dessinée en secours`.

---

## Ajouts après la relecture finale

**Exécution :** Tasks 1-2 (version dessinée) puis, à la demande de Joseph, Tasks 3-4 (vraie 3D Three.js, dessin conservé en secours). Relecture finale (opus) : prête avec correctifs ; une vague de corrections (2165f15) : cadrage d'ouverture sur écran large (V7), plancher de distance caméra en plongée (V8), repli sur perte du contexte WebGL, `failIfMajorPerformanceCaveat`, contrôle de bundle strict, pagnes à la place de la robe dans le dessin. Contrôle visuel du build servi par le backend en 375×812 et 1280×800 : déroulé complet correct, console sans erreur.

**Arbitrages pris pendant l'exécution :**
- Test de la Task 2 : légendes cherchées dans la section du colis (« Commandes sur WhatsApp » existe déjà deux fois sur la page).
- Légendes sous les produits à toutes les largeurs dans le dessin (pas « à côté » sur ordinateur).
- `rabats` exprimés de 0 (ouvert) à 1 (fermé) ; conversion en angles dans `sceneColis.js`.
- Défauts vus à l'écran sur le dessin (V2–V6) repris comme exigences de la 3D plutôt que corrigés dans le dessin : la version de secours garde un colis petit et des légendes serrées sur mobile.
- Sur téléphone en portrait, le carton est limité par la largeur (~80 % de large) plutôt que « moitié de la hauteur ».
- Trois mineures peu coûteuses ajoutées à la vague de corrections (contrôle de bundle strict, `failIfMajorPerformanceCaveat`, pagnes dans le dessin).

**Reste ouvert (mineures, non bloquantes) :**
- Création de la scène : textures 1024² et compilation des shaders peuvent figer le défilement ~0,5–1 s sur un Android modeste (pistes : kraft 512², `compileAsync`, `requestIdleCallback`, densité 1,5 sur mobile).
- Ne pas charger la 3D (575 kB) si `navigator.connection.saveData` ou réseau `2g`.
- Fondu enchaîné quand la 3D remplace le dessin en plein défilement.
- Téléphone en paysage (hauteur ≤ 480 px) : la 3D reste centrée et recouvre le titre (correctif proposé : `camera.setViewOffset`).
- Le plancher de distance V8 s'active aussi sur tablette en portrait (rapport 0,62–1) : recul un peu plus grand, sans défaut visible ; le commentaire « jamais en portrait » est inexact.
- Tests 3D sur composants simulés : l'alignement légendes/produits et le cadrage reposent sur le contrôle visuel.
- Avertissement Vite « chunk > 500 kB » pour le chunk Three (chargé à la demande, attendu).
