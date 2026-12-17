import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import api from '../services/api';
import authReducer from '../store/authSlice';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }));

const monter = (Composant) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  return render(
    <Provider store={store}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Composant />
      </MemoryRouter>
    </Provider>,
  );
};

describe('accueil public : Espace client et Espace vendeur', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    api.get.mockResolvedValue({ data: {} });
  });

  it('barre du haut : « Espace client » vers /app, « Espace vendeur » vers /connexion, plus de « Connexion »', () => {
    monter(Navbar);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('link', { name: 'Espace client' })[0]).toHaveAttribute('href', '/app');
    expect(within(nav).getAllByRole('link', { name: 'Espace vendeur' })[0]).toHaveAttribute('href', '/connexion');
    expect(within(nav).queryByRole('link', { name: 'Connexion' })).toBeNull();
  });

  it('menu du téléphone : les deux espaces', () => {
    monter(Navbar);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    expect(screen.getAllByRole('link', { name: 'Espace client' })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Espace vendeur' })).toHaveLength(2);
  });

  it('pied de page : les deux espaces, plus de « Connexion »', () => {
    monter(Footer);
    expect(screen.getByRole('link', { name: 'Espace client' })).toHaveAttribute('href', '/app');
    expect(screen.getByRole('link', { name: 'Espace vendeur' })).toHaveAttribute('href', '/connexion');
    expect(screen.queryByRole('link', { name: 'Connexion' })).toBeNull();
  });
});
