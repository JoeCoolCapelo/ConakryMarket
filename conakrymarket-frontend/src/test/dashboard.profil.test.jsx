import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import api from '../services/api';
import Profil from '../pages/dashboard/Profil';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const monter = () => {
  localStorage.setItem('token', 'ancien');
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { token: 'ancien', utilisateur: { id: 'u1', role: 'marchand', nom: 'Fanta', email: 'fanta@example.com', telephone: '+224620000000' }, boutique: null } },
  });
  render(<Provider store={store}><MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Profil /></MemoryRouter></Provider>);
  return store;
};

describe('Profil', () => {
  beforeEach(() => vi.clearAllMocks());

  it('après un changement de mot de passe, le nouveau jeton remplace l\'ancien et la session continue', async () => {
    api.post.mockResolvedValue({ data: { message: 'Mot de passe modifié.', token: 'nouveau-jeton' } });
    const store = monter();
    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), { target: { value: 'ancienMdp1' } });
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), { target: { value: 'nouveauMdp2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    await waitFor(() => expect(localStorage.getItem('token')).toBe('nouveau-jeton'));
    expect(api.post).toHaveBeenCalledWith('/auth/mot-de-passe', { actuel: 'ancienMdp1', nouveau: 'nouveauMdp2' });
    expect(store.getState().auth.token).toBe('nouveau-jeton');
    expect(store.getState().auth.utilisateur.nom).toBe('Fanta');
  });

  it('un mot de passe actuel incorrect affiche le message sans toucher au jeton', async () => {
    api.post.mockRejectedValue(erreurApi(400, { code: 'MOT_DE_PASSE_INCORRECT', message: 'Mot de passe actuel incorrect.' }));
    monter();
    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), { target: { value: 'faux' } });
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), { target: { value: 'nouveauMdp2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('Mot de passe actuel incorrect.')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('ancien');
  });

  it('modifie le nom et le téléphone ; l\'email est affiché en lecture seule', async () => {
    api.patch.mockResolvedValue({ data: { user: { id: 'u1', role: 'marchand', nom: 'Fanta B', email: 'fanta@example.com', telephone: '+224621111111' } } });
    const store = monter();
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Fanta B' } });
    fireEvent.change(screen.getByLabelText('Téléphone'), { target: { value: '+224621111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/auth/moi', { nom: 'Fanta B', telephone: '+224621111111' }));
    await waitFor(() => expect(store.getState().auth.utilisateur.nom).toBe('Fanta B'));
  });
});
