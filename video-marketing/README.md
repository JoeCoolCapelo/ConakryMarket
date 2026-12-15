# Vidéo de présentation ConakryMarket

Vidéo verticale (1080 × 1920, 30 images/s, environ 77 s) pour TikTok, Reels et les statuts WhatsApp.
Elle est montée avec [Remotion](https://www.remotion.dev/) à partir de vraies captures du site.

## Déroulé

| # | Plan | Durée |
|---|------|-------|
| 1 | Accroche : « Tu vends sur WhatsApp ? », avec les messages des clients qui s'empilent | 5 s |
| 2 | La boutique sur le téléphone, posé sur un socle blanc, avec des produits qui flottent autour | 10 s |
| 3 | Étape 1 : créer sa boutique (un nom se tape dans le vrai formulaire) | 8 s |
| 4 | Étape 2 : ajouter un produit (la fiche se construit champ par champ) | 8 s |
| 5 | Étape 3 : partager son lien (WhatsApp, Facebook, Instagram) | 8 s |
| 6 | Deux boutiques, deux styles : Mode Fanta et Tech Kaloum | 10 s |
| 7 | Le client commande sans compte ; le vendeur est prévenu sur WhatsApp ; paiement Orange Money ou à la livraison | 10 s |
| 8 | Tableau de bord, puis « 0 GNF de commission » | 8 s |
| 9 | Marque, bouton « Créer ma boutique », essai gratuit et adresse du site | 10 s |

Les textes reprennent les promesses déjà affichées sur le site :
- « prêts en 5 minutes » (page d'inscription) ;
- les commandes sur WhatsApp, Orange Money ou paiement à la livraison (accueil) ;
- aucune commission sur les ventes (FAQ) ;
- l'essai gratuit (formules).

## Refaire la vidéo

Le site local doit tourner sur `http://localhost:5000`, avec les boutiques de démonstration.

```powershell
npm install
npm run capture   # recapture les pages du site (vue téléphone)
npm run render    # out/conakrymarket-promo.mp4
npx remotion render src/index.ts Promo out/conakrymarket-promo-sans-musique.mp4 --props=props-nobgm.json
npm run studio    # aperçu et retouches dans le navigateur
```

`npm run capture` lit `DEMO_PASSWORD` dans `conakrymarket-backend/.env` pour ouvrir le tableau de bord de la démo. Le mot de passe n'est jamais affiché.

Les textes sont dans `src/scenes.tsx`. Le minutage et les bruitages sont dans `src/Promo.tsx`.

## Sons (licence Mixkit : usage commercial gratuit, sans mention obligatoire)

| Fichier | Titre | Lien |
|---|---|---|
| house-vibez.mp3 | House Vibez (Lily J) | https://assets.mixkit.co/music/745/745.mp3 |
| whoosh-fast.mp3 | Fast whoosh transition | https://assets.mixkit.co/active_storage/sfx/1490/1490-preview.mp3 |
| swoosh-quick.mp3 | Fast small sweep transition | https://assets.mixkit.co/active_storage/sfx/166/166-preview.mp3 |
| air-woosh-quick.mp3 | Quick air woosh | https://assets.mixkit.co/active_storage/sfx/2605/2605-preview.mp3 |
| wind-swoosh-short.mp3 | Short wind swoosh | https://assets.mixkit.co/active_storage/sfx/1461/1461-preview.mp3 |
| impact-deep-whoosh.mp3 | Cinematic whoosh deep impact | https://assets.mixkit.co/active_storage/sfx/1143/1143-preview.mp3 |
| bass-hit-short.mp3 | Short bass hit | https://assets.mixkit.co/active_storage/sfx/2299/2299-preview.mp3 |
| shimmer-sparkle-sweep.mp3 | Sweeping sparkle presentation intro | https://assets.mixkit.co/active_storage/sfx/2633/2633-preview.mp3 |
| sparkle-touch.mp3 | Magic sparkle touch | https://assets.mixkit.co/active_storage/sfx/3083/3083-preview.mp3 |
| switch-tap.mp3 | On or off light switch tap | https://assets.mixkit.co/active_storage/sfx/2585/2585-preview.mp3 |
| ui-message-pop.mp3 | Message pop alert | https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3 |

Les photos de produits sont celles des boutiques de démonstration (Unsplash). Les polices Inter et Anton (licence SIL Open Font) sont copiées dans `public/fonts`.

Remotion est gratuit pour un particulier ou une petite équipe. Une entreprise plus grande peut avoir besoin d'une licence : voir https://github.com/remotion-dev/remotion/blob/main/LICENSE.md
