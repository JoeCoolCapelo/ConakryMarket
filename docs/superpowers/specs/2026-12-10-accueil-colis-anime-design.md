# Accueil publique : un colis qu'on emballe au défilement — design court

## Intention
Le haut de la page d'accueil publique (`/`) raconte en défilant ce que fait ConakryMarket : des produits de commerçants qui partent dans un colis prêt à livrer. La structure est celle de la vidéo de référence (site « All Star » : produit qui s'éclate en couches légendées, puis mis en boîte, couvercle fermé, logo), mais l'objet est un colis et non un burger.

## Objectifs
- Remplacer seulement la section d'ouverture actuelle (`<section>` hero de `src/pages/Home.jsx`). Le reste de la page (avantages, comment ça marche, boutiques, tarifs, chiffres, FAQ) ne change pas et joue le rôle de « la gamme » de la vidéo.
- Garder le titre exact « Créez votre boutique en ligne en 5 minutes » (h1) et le bouton « Créer ma boutique » vers `/inscription`.
- Fluide sur un Android d'entrée de gamme et sur une connexion lente.

## Non-objectifs
- Pas de 3D, pas de photos détourées, pas de série d'images.
- Pas de changement aux vitrines (`/b/<slug>`) ni au tableau de bord.

## Anti-objectifs
- Une page qui saccade ou qui charge plusieurs Mo.
- Un titre ou un bouton d'inscription caché tant qu'on n'a pas défilé.
- Une animation imposée à qui a demandé « réduire les animations » dans son système.

## Approches envisagées
- **Illustré en code (retenu par Joseph)** : carton et produits en SVG, animés au défilement. Léger, net à toutes les tailles ; rendu « dessin ».
- 3D en direct (Three.js) : plus réaliste, ~150 Ko de plus, risque de saccades sur petits téléphones.
- Série de photos : fidèle à la vidéo mais il faut photographier un vrai carton et la page devient lourde.

## Ce qui est décidé
**Déroulé (une section haute d'environ 300 vh, avec une scène collée à l'écran pendant qu'on défile) :**
1. **Ouverture (0 → 15 %)** : fond sombre, titre h1, phrase d'accroche et les deux boutons, comme aujourd'hui. Les trois produits sont groupés au centre, au-dessus d'un carton ouvert.
2. **Éclaté (15 → 45 %)** : le titre s'efface vers le haut ; les trois produits s'écartent et flottent, chacun avec sa légende :
   - robe en wax — « Votre catalogue en ligne » ;
   - téléphone — « Commandes sur WhatsApp » ;
   - sac de riz — « Paiement Orange Money ou à la livraison ».
3. **Mise en boîte (45 → 75 %)** : les légendes s'effacent, les produits descendent l'un après l'autre dans le carton.
4. **Fermeture (75 → 90 %)** : les rabats se replient, une bande d'adhésif passe.
5. **Prêt à livrer (90 → 100 %)** : l'étiquette ConakryMarket se colle, un tampon « Livré à Conakry » ; le bouton « Créer ma boutique » réapparaît. Puis la page continue normalement.

**Technique (choix de Claude) :**
- `useScroll` / `useTransform` de framer-motion (déjà dans le projet) sur la section ; aucune nouvelle dépendance, `verifier:bundle` doit rester OK.
- Illustrations SVG en ligne dans un composant dédié (`src/components/accueil/ColisAnime.jsx`), décoratives (`aria-hidden`) ; les légendes sont du vrai texte.
- Couleurs : carton kraft, orange `primary` (#EA580C) et vert `secondary` (#047857) de la marque, fond sombre comme le hero actuel.
- `prefers-reduced-motion` : pas de scène collée ni d'animation ; on affiche le hero simple (titre, boutons), le colis fermé et les trois légendes en liste.
- Mobile (375 px) : même déroulé, produits plus petits, légendes sous les produits plutôt qu'à côté ; hauteur basée sur `svh` pour la barre d'adresse.

**Tests :**
- Le test existant du hero (h1 et lien `/inscription`) reste vert.
- Les trois légendes sont présentes dans le document.
- En mouvement réduit, la scène collée n'est pas rendue et les légendes sont en liste.

## Laissé au constructeur
Dessin exact des SVG, courbes d'accélération, tailles précises, ordre de chute des produits.

## Révision — passage en vraie 3D (validée par Joseph le 2026-12-10)
Après avoir vu la version dessinée, Joseph veut de la 3D « comme sur la vidéo ».

**Ce qui change :**
- La scène est rendue en **3D temps réel avec Three.js** : carton kraft en volume (texture kraft, ombres), quatre rabats qui pivotent réellement, bande d'adhésif, étiquette ConakryMarket et tampon « Livré à Conakry » posés sur le dessus.
- Produits en volume, qui flottent et tournent légèrement : **téléphone**, **sac de riz** et **pile de pagnes en wax pliés** (remplace la robe, trop difficile à modéliser proprement).
- La caméra tourne doucement autour de la scène au fil du défilement.
- **Une dépendance ajoutée : `three`.** Elle n'est chargée que sur la page d'accueil, à la demande, après l'affichage du titre ; l'entrée et les vitrines ne l'importent pas.
- La version dessinée (SVG) reste la **version de secours** : sans WebGL, en mouvement réduit, et pendant le chargement de la 3D.

**Ce qui ne change pas :** déroulé et bornes de phases, titre/boutons/légendes en vrai texte visibles à l'arrivée, légendes exactes, mouvement réduit sans animation.

**Corrigé au passage (vu dans le navigateur sur la version dessinée) :** le colis doit être grand et centré (pas collé en bas avec un vide au-dessus) ; légendes lisibles sans chevauchement à 375 px ; bouton final « Créer ma boutique » réellement visible en fin de course ; tampon lisible et dans le carton ; la section suivante ne recouvre pas le bas de la scène.

**Limite assumée :** rendu 3D net et éclairé, pas photoréaliste (les images de la vidéo sont des rendus précalculés).
