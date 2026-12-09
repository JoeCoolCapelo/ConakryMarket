import { describe, it, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import reducer, { connecte, deconnecte, jetonRenouvele, boutiqueChargee } from '../store/authSlice';

const creerStore = () => configureStore({ reducer: { auth: reducer } });
const utilisateur = { id: 'u1', role: 'marchand', nom: 'Aïssatou' };

describe('authSlice', () => {
  it('connecte persiste token et utilisateur', () => {
    const store = creerStore();
    store.dispatch(connecte({ token: 'a', utilisateur, boutique: { slug: 'x' } }));
    expect(store.getState().auth).toEqual({ token: 'a', utilisateur, boutique: { slug: 'x' } });
    expect(localStorage.getItem('token')).toBe('a');
    expect(JSON.parse(localStorage.getItem('utilisateur'))).toEqual(utilisateur);
  });

  it('jetonRenouvele remplace le jeton, localStorage suit', () => {
    const store = creerStore();
    store.dispatch(connecte({ token: 'ancien', utilisateur }));
    store.dispatch(jetonRenouvele('nouveau'));
    expect(store.getState().auth.token).toBe('nouveau');
    expect(store.getState().auth.utilisateur).toEqual(utilisateur);
    expect(localStorage.getItem('token')).toBe('nouveau');
  });

  it('boutiqueChargee stocke la boutique sans la persister', () => {
    const store = creerStore();
    store.dispatch(boutiqueChargee({ slug: 'x' }));
    expect(store.getState().auth.boutique).toEqual({ slug: 'x' });
    expect(localStorage.getItem('boutique')).toBeNull();
  });

  it('deconnecte vide état et localStorage', () => {
    const store = creerStore();
    store.dispatch(connecte({ token: 'a', utilisateur }));
    store.dispatch(deconnecte());
    expect(store.getState().auth).toEqual({ token: null, utilisateur: null, boutique: null });
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('utilisateur')).toBeNull();
  });
});
