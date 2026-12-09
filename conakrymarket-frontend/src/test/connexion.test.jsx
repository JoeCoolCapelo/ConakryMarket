import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import api from '../services/api';
import Login from '../pages/Login';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const monter = (chemin) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[chemin]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/connexion" element={<Login />} />
          <Route path="/dashboard" element={<p>espace marchand</p>} />
          <Route path="/dashboard/produits" element={<p>page produits</p>} />
          <Route path="/admin" element={<p>espace admin</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

const seConnecter = async (role) => {
  api.post.mockResolvedValue({ data: { token: 't', user: { id: 'u', nom: 'Test', role }, boutique: null } });
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Adresse email'), 'test@example.com');
  await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1');
  await user.click(screen.getByRole('button', { name: /Se connecter/ }));
};

describe('page Connexion', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirige un admin vers /admin', async () => {
    monter('/connexion');
    await seConnecter('admin');
    expect(await screen.findByText('espace admin')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe('/auth/connexion');
  });

  it('redirige un marchand vers sa page de retour', async () => {
    monter('/connexion?retour=/dashboard/produits');
    await seConnecter('marchand');
    expect(await screen.findByText('page produits')).toBeInTheDocument();
  });

  it('comprend aussi un retour encodé par les gardes', async () => {
    monter('/connexion?retour=%2Fdashboard%2Fproduits');
    await seConnecter('marchand');
    expect(await screen.findByText('page produits')).toBeInTheDocument();
  });

  it("ignore un retour hors de l'espace du rôle (URL absolue)", async () => {
    monter('/connexion?retour=https://evil.com');
    await seConnecter('marchand');
    expect(await screen.findByText('espace marchand')).toBeInTheDocument();
  });

  it('ignore un retour vers /admin pour un marchand et un retour protocole-relatif', async () => {
    monter('/connexion?retour=//evil.com');
    await seConnecter('admin');
    expect(await screen.findByText('espace admin')).toBeInTheDocument();
  });

  it('affiche le message de l\'API sur des identifiants faux', async () => {
    api.post.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 401, data: { code: 'IDENTIFIANTS_INVALIDES', message: 'Email ou mot de passe incorrect.' } } }));
    monter('/connexion');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Adresse email'), 'test@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'faux');
    await user.click(screen.getByRole('button', { name: /Se connecter/ }));
    expect(await screen.findByText('Email ou mot de passe incorrect.')).toBeInTheDocument();
  });

  it('propose le lien Mot de passe oublié', () => {
    monter('/connexion');
    expect(screen.getByRole('link', { name: 'Mot de passe oublié ?' })).toHaveAttribute('href', '/mot-de-passe-oublie');
  });
});
