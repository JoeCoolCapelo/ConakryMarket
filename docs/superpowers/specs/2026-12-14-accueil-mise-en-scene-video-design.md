# Accueil : mise en scène calquée sur la vidéo de référence

Demande : reproduire fidèlement l'expérience de la vidéo `WhatsApp Video 2026-12-07 at 13.35.26.mp4` (site « All Star Burgers » filmé sur un ordinateur) sur la page d'accueil publique, avec notre colis à la place du burger. Le commerçant a délégué tous les choix (« tu peux aller directement avec tes choix »).

## Cartographie de la vidéo (relevée image par image, 0 → 10 s)

| Temps | Section | Ce qu'on voit | Comportement |
|---|---|---|---|
| 0 – 1,2 s | 1. Hero | Fond sombre, très gros titre condensé à gauche (« Built like an all-star »), une phrase, deux boutons ; grande photo du produit à droite | Au chargement, statique ; au premier défilement le titre et les boutons montent et s'effacent |
| 1,2 – 3 s | 2. « The stack » | Le fond passe au crème ; le produit s'éclate en couches empilées verticalement ; grand titre condensé à gauche | Scène épinglée ; l'écartement des couches suit le défilement |
| 3,5 – 4,5 s | 3a. Mise en boîte | Les couches se rassemblent et le produit descend dans une boîte de marque sombre, avec accompagnements | Toujours épinglé ; fond qui redevient sombre |
| 5 – 7 s | 3b. Promo de marque | Titre promotionnel (« Overtime shakes ») ; le couvercle se ferme ; la face de la boîte remplit l'écran avec le logo en très grand | Grande composition graphique, logo de marque géant |
| 7,4 s | Transition | Fond crème, très grand titre « The lineup » qui entre en glissant sur le côté | Le titre se déplace horizontalement au défilement |
| 8 – 10 s | 4. Lineup | Grille de cartes : photo du produit, nom en condensé, description, prix, boutons | Défilement normal |

Pas d'animation de chargement notable ; tout est piloté par le défilement.

## Ce qui est repris, ce qui est adapté

- **Structure, ordre, épinglage, alternance sombre → crème → sombre → crème, titres condensés géants** : repris tels quels.
- **Produit** : notre colis 3D existant (pagnes, téléphone, sac de riz) tient le rôle du burger ; sa chronologie (`etatColis`) ne change pas.
- **Rendu photo** : la vidéo d'origine est une vraie photo animée par IA. Le lecteur `ColisVideo` (commit aca15c4) prendra le relais de la 3D dès qu'une vidéo réaliste du colis sera fournie (`VIDEO_COLIS`).
- **Lineup** : nos vraies boutiques vitrines (réglage admin `boutiques_vitrines`), jamais de produits inventés. Liste vide : une carte qui invite à créer sa boutique.
- Les sections suivantes de l'accueil (avantages, étapes, commerces, tarifs, chiffres, FAQ) restent en place.

## Choix techniques

- **framer-motion seul** (déjà utilisé par toute la scène) plutôt que GSAP + ScrollTrigger + Lenis : deux moteurs pilotant le même défilement se contrediraient, et la scène épinglée (`position: sticky` + `useScroll`) fait déjà ce que ferait un pin ScrollTrigger. Pas de nouvelle dépendance.
- **Typographie d'affiche** : Anton (Google Fonts, déjà autorisé par la CSP), famille Tailwind `affiche`, pour les titres géants ; le texte courant reste en Inter.
- **Couleurs** : nuit indigo `#161B33` (teinture indigo des pagnes) à la place du noir, kraft `#E9DCC6` (le carton) à la place du crème, orange de marque `#EA580C`.
- Section épinglée allongée à 400 svh pour retrouver le rythme posé de la vidéo.
- Mouvement réduit : version statique existante, plus la lineup sans glissement.

## Réalisé et vérifié (2026-12-14)

Vérifié dans le navigateur à 375 × 812, 768 × 1024 et 1280 × 800, sur la base de démo locale :

- **Hero** sur fond nuit, titre Anton ; sur grand écran, texte à gauche et colis à droite.
- **Chapitre « Votre boutique, couche par couche. »** sur fond kraft pendant l'éclaté.
- **Chapitre « Commande reçue. Colis bouclé. »** pendant la mise en carton.
- **Retour au fond nuit** pour la fermeture, puis « Conakry★Market » géant sous le colis étiqueté, avec « 14 jours d'essai, sans engagement » et le bouton d'inscription.
- **« La vitrine »** sur fond kraft : le titre glisse depuis la droite, puis viennent les vraies boutiques vitrines.

Résultats : 253 tests frontend passent, le build et `verifier:bundle` sont OK, aucun débordement horizontal.

## Décisions prises en cours de route

- **Chapitres sur tablette :** sous 1024 px, ils restent en bas de l'écran. Placés au milieu à gauche, ils recouvraient le carton.
- **Décalage du colis :** il est appliqué dès 768 px, aux légendes 3D comme au colis.
- **Marque géante :** elle passe sous le colis et non derrière, sinon elle était illisible.
- **Lineup :** les boutiques vitrines y ont été déplacées. L'ancienne section « Ils vendent déjà » est supprimée.
- **Base `conakry_dev` :** elle avait disparu du conteneur local (absente des journaux depuis le 10/12). Je l'ai recréée avec `migrate deploy`, puis `db:seed`, comme la première fois.

## Reste ouvert

- La vidéo réaliste du colis, à générer par le commerçant. Il suffit ensuite de renseigner `VIDEO_COLIS`.
- Sur tablette, en fin d'éclaté, le sac de riz touche le bord droit de l'écran.
