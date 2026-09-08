# Responsive Mobile — ConakryMarket

Cette archive contient tous les fichiers créés/modifiés pour la version mobile
(BottomNav, Favoris, Home/ProductDetail/Catalogue mobile).

## Installation

1. Extraire ce zip **à la racine de ton repo local** (là où se trouve le dossier
   `conakrymarket-frontend`). Les fichiers vont s'écraser/s'ajouter au bon endroit
   grâce à l'arborescence conservée.

2. Vérifier que la dépendance `react-icons` est bien installée (déjà utilisée
   dans le projet, donc normalement rien à faire) :
   ```bash
   cd conakrymarket-frontend
   npm install
   ```

3. Tester en local :
   ```bash
   npm run dev
   ```

4. Commit + push :
   ```bash
   git add .
   git commit -m "Ajout responsive mobile : BottomNav, Favoris, Home/ProductDetail/Catalogue mobile"
   git push origin main
   ```

## Fichiers NOUVEAUX

- `src/components/BottomNav.jsx` — barre de navigation fixe mobile (5 onglets)
- `src/components/PromoBanner.jsx` — carrousel promo mobile (Home)
- `src/components/ProductListItem.jsx` — carte produit format liste (Catalogue mobile)
- `src/hooks/useFavorites.js` — hook favoris (toggle/remove/clear/isFavorite)
- `src/pages/Favorites.jsx` — page `/favoris`
- `src/store/favoritesSlice.js` — slice Redux favoris (persisté en localStorage)

## Fichiers MODIFIÉS

- `src/App.jsx` — intégration `BottomNav`, route `/favoris`, padding mobile
- `src/store/store.js` — ajout du reducer `favorites`
- `src/components/ProductCard.jsx` — bouton cœur favoris
- `src/index.css` — utilitaire `.scrollbar-hide`
- `src/pages/Home.jsx` — section mobile complète (search, promo, catégories, ventes)
  ajoutée en plus de la version desktop (inchangée, encapsulée dans `hidden md:block`)
- `src/pages/ProductDetail.jsx` — overlay mobile (retour/favoris/partage),
  compteur d'images, barre d'action fixe en bas
- `src/pages/Catalogue.jsx` — header compact mobile, tabs catégories,
  liste verticale mobile (desktop toujours en grille, inchangé)

## Notes importantes

- **Rien n'a été supprimé côté desktop.** Tout le contenu existant est conservé,
  simplement encapsulé dans `hidden md:block` / affiché en parallèle d'un bloc
  `md:hidden` pour mobile.
- Le tri ("Trier par") du catalogue reste desktop-only pour l'instant (absent
  de la maquette mobile fournie).
- Écran Splash/Onboarding pas encore fait (prochaine étape si besoin).
