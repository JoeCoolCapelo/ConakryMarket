import { createSlice } from '@reduxjs/toolkit';
import { retenirBoutiqueVendeur } from '../utils/boutiquesVisitees';

const lireUtilisateur = () => {
  try {
    return JSON.parse(localStorage.getItem('utilisateur'));
  } catch {
    return null;
  }
};

const token = localStorage.getItem('token');
const utilisateur = token ? lireUtilisateur() : null;

// La boutique du marchand n'est pas persistée : elle est rechargée par GET /api/marchand/boutique.
const initialState = { token: token && utilisateur ? token : null, utilisateur, boutique: null };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    connecte: (state, { payload }) => {
      state.token = payload.token;
      state.utilisateur = payload.utilisateur;
      state.boutique = payload.boutique ?? null;
      if (payload.utilisateur?.role === 'marchand') retenirBoutiqueVendeur(payload.boutique);
      localStorage.setItem('token', payload.token);
      localStorage.setItem('utilisateur', JSON.stringify(payload.utilisateur));
    },
    deconnecte: (state) => {
      state.token = null;
      state.utilisateur = null;
      state.boutique = null;
      localStorage.removeItem('token');
      localStorage.removeItem('utilisateur');
    },
    // Après un changement de mot de passe, le nouveau jeton remplace l'ancien.
    jetonRenouvele: (state, { payload }) => {
      state.token = payload;
      localStorage.setItem('token', payload);
    },
    boutiqueChargee: (state, { payload }) => {
      state.boutique = payload;
      if (state.utilisateur?.role === 'marchand') retenirBoutiqueVendeur(payload);
    },
    utilisateurMisAJour: (state, { payload }) => {
      state.utilisateur = payload;
      localStorage.setItem('utilisateur', JSON.stringify(payload));
    },
  },
});

export const { connecte, deconnecte, jetonRenouvele, boutiqueChargee, utilisateurMisAJour } = authSlice.actions;

export default authSlice.reducer;
