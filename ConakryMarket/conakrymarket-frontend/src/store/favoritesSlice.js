import { createSlice } from '@reduxjs/toolkit';

const stored = localStorage.getItem('favorites');

const initialState = {
  items: stored ? JSON.parse(stored) : [], // tableau de produits complets
};

const persist = (items) => {
  localStorage.setItem('favorites', JSON.stringify(items));
};

const favoritesSlice = createSlice({
  name: 'favorites',
  initialState,
  reducers: {
    toggleFavorite: (state, action) => {
      const product = action.payload;
      const exists = state.items.find((item) => item.pid === product.pid);
      if (exists) {
        state.items = state.items.filter((item) => item.pid !== product.pid);
      } else {
        state.items.push(product);
      }
      persist(state.items);
    },
    removeFavorite: (state, action) => {
      state.items = state.items.filter((item) => item.pid !== action.payload);
      persist(state.items);
    },
    clearFavorites: (state) => {
      state.items = [];
      persist(state.items);
    },
  },
});

export const { toggleFavorite, removeFavorite, clearFavorites } = favoritesSlice.actions;

export const selectFavorites = (state) => state.favorites.items;
export const selectFavoritesCount = (state) => state.favorites.items.length;
export const selectIsFavorite = (productId) => (state) =>
  state.favorites.items.some((item) => item.pid === productId);

export default favoritesSlice.reducer;
