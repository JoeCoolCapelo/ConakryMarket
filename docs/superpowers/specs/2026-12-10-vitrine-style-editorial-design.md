# Vitrines : style éditorial — design court

## Intention
Donner à toutes les vitrines `/b/<slug>` une allure haut de gamme, à la manière de la boutique de référence choisie par le concepteur (typographie de magazine, grande bannière photo, navigation mobile en bas, sections aérées), sans casser l'identité de chaque boutique ni le parcours de commande. On reprend le style et la structure, jamais le nom, les textes ou les photos du site de référence.

## Objectifs
- Un seul nouveau style appliqué à toutes les boutiques.
- Chaque boutique garde sa couleur (accent), son logo, sa bannière, ses produits.
- Agréable d'abord sur téléphone.

## Hors périmètre (choix du concepteur : « le style seulement »)
Pas de favoris, pas de commande sur mesure, pas d'ensembles de pièces, pas de nouveau champ en base, pas de changement du tableau de bord marchand, de l'API ni du parcours commande/suivi.

## À ne pas faire (anti-objectifs)
- Alourdir le premier chargement de la vitrine (le contrôle `verifier:bundle` doit rester vert ; pas de framer-motion côté vitrine).
- Sortir de la CSP : polices seulement via Google Fonts, images seulement Cloudinary/Unsplash/locales.
- Rendre une boutique illisible : texte sur photo toujours sur un voile sombre, contraste suffisant quelle que soit la couleur de la boutique.

## Approches considérées
1. **Un seul nouveau style pour toutes les boutiques** — retenue par le concepteur : simple, toutes les vitrines montent en gamme d'un coup ; ton chic pour tous, atténué par la couleur et la photo de chaque boutique.
2. Deux styles au choix du marchand — écartée pour l'instant : champ en base, réglage au tableau de bord, deux habillages à maintenir. Reste possible plus tard.

## Le design
- **Polices** : titres en serif élégant (Bodoni Moda), texte en sans-serif fin (Instrument Sans), chargées depuis Google Fonts ; la plateforme (accueil, tableau de bord, admin) garde Inter.
- **En-tête** : nom de la boutique centré en serif (logo rond à côté s'il existe) ; sur ordinateur, liens Produits et Panier avec compteur ; sur téléphone, en-tête réduit au nom, la navigation passe en bas.
- **Barre d'onglets mobile** (fixe en bas, téléphone seulement) : Accueil, Produits, Panier (avec compteur), WhatsApp. L'onglet actif prend la couleur de la boutique. Le bouton WhatsApp flottant actuel disparaît sur téléphone (remplacé par l'onglet) et reste sur ordinateur.
- **Accueil** :
  - grande bannière pleine largeur : la bannière de la boutique, sinon un dégradé de sa couleur ; voile sombre ; description en grand titre serif ; bouton « Voir la collection » ;
  - catégories en rangée défilante sur téléphone ;
  - « La sélection » (produits mis en avant) puis « Nouveautés », cartes aérées ;
  - section « Commander en trois gestes » : 1. Choisissez (panier sans compte), 2. Confirmez (commande envoyée à la boutique, échange sur WhatsApp si elle a un numéro), 3. Payez (les moyens de paiement réels de la boutique, issus de `moyens_paiement`).
- **Cartes produit** : image haute aux coins doux, nom en serif, prix discret, bouton d'ajout sobre ; effet de survol en CSS.
- **Pages Produits, Fiche produit, Panier, Commande, Confirmation, Suivi** : mêmes contenus et comportements, habillage harmonisé (titres serif, boutons arrondis couleur boutique, fonds clairs).
- **Pied de page** : sobre, nom en serif, coordonnées existantes.

## Laissé au réalisateur
Tailles exactes, espacements, ombres, découpage des composants, textes des petites étiquettes — en restant cohérent avec ce qui précède et avec les tests existants (à adapter quand un libellé change).
