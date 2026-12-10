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
