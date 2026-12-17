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
import SectionDeuxFacteurs from '../components/admin/SectionDeuxFacteurs';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const erreurApi = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });
const sessionAdmin = { token: 'session', user: { id: 'a', nom: 'Admin', role: 'admin', deux_facteurs: true }, boutique: null };

const monter = (element = <Login />, chemin = '/connexion', auth = undefined) => {
  const store = configureStore({ reducer: { auth: authReducer }, ...(auth && { preloadedState: { auth } }) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[chemin]}>
        <Routes>
          <Route path="/connexion" element={chemin === '/connexion' ? element : <p>page connexion</p>} />
          <Route path="/admin/profil" element={element} />
          <Route path="/admin" element={<p>espace admin</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
};

const saisirIdentifiants = async (user) => {
  await user.type(screen.getByLabelText('Adresse email'), 'admin@example.com');
  await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1');
  await user.click(screen.getByRole('button', { name: /Se connecter/ }));
};

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('connexion admin : code de l’application', () => {
  it('mot de passe → étape code, sans session ; bon code → espace admin', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { deux_facteurs: 'requis', jeton_2fa: 'j2fa' } });
    const store = monter();
    await saisirIdentifiants(user);
    expect(await screen.findByRole('heading', { name: 'Vérification en deux étapes' })).toBeInTheDocument();
    expect(store.getState().auth.token).toBeNull();

    api.post.mockResolvedValueOnce({ data: sessionAdmin });
    await user.type(screen.getByLabelText('Code de votre application'), '123456');
    await user.click(screen.getByRole('button', { name: 'Vérifier' }));
    expect(await screen.findByText('espace admin')).toBeInTheDocument();
    expect(api.post).toHaveBeenLastCalledWith('/auth/2fa/verifier', { jeton_2fa: 'j2fa', code: '123456' }, { silencieux: true });
    expect(store.getState().auth.token).toBe('session');
  });

  it('code faux : message, on reste ; jeton bloqué : retour au mot de passe avec le message', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { deux_facteurs: 'requis', jeton_2fa: 'j2fa' } });
    monter();
    await saisirIdentifiants(user);
    api.post.mockRejectedValueOnce(erreurApi(400, { code: 'CODE_INVALIDE', message: 'Code incorrect.' }));
    await user.type(await screen.findByLabelText('Code de votre application'), '000000');
    await user.click(screen.getByRole('button', { name: 'Vérifier' }));
    expect(await screen.findByText('Code incorrect.')).toBeInTheDocument();

    api.post.mockRejectedValueOnce(erreurApi(401, { code: 'JETON_2FA_INVALIDE', message: 'Reconnectez-vous avec votre mot de passe.' }));
    await user.type(screen.getByLabelText('Code de votre application'), '111111');
    await user.click(screen.getByRole('button', { name: 'Vérifier' }));
    expect(await screen.findByText('Reconnectez-vous avec votre mot de passe.')).toBeInTheDocument();
    expect(screen.getByLabelText('Mot de passe')).toHaveValue('');
  });
});

describe('connexion admin : activation obligatoire', () => {
  it('QR code et clé, premier code, codes de secours, puis « J’ai noté mes codes » ouvre l’admin', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { deux_facteurs: 'a_configurer', jeton_2fa: 'j2fa' } })
      .mockResolvedValueOnce({ data: { qr: 'data:image/png;base64,AAAA', cle: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567' } });
    const store = monter();
    await saisirIdentifiants(user);
    expect(await screen.findByRole('heading', { name: 'Activez la double authentification' })).toBeInTheDocument();
    expect(await screen.findByAltText(/QR code à scanner/)).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(screen.getByText('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567')).toBeInTheDocument();

    const codes = ['aaaa-bbbb', 'cccc-dddd'];
    api.post.mockResolvedValueOnce({ data: { ...sessionAdmin, codes_secours: codes } });
    await user.type(screen.getByLabelText("Code affiché par l'application"), '654321');
    await user.click(screen.getByRole('button', { name: 'Activer' }));
    expect(await screen.findByText('aaaa-bbbb')).toBeInTheDocument();
    expect(store.getState().auth.token).toBeNull(); // pas d'entrée avant d'avoir vu les codes
    await user.click(screen.getByRole('button', { name: "J'ai noté mes codes" }));
    expect(await screen.findByText('espace admin')).toBeInTheDocument();
    expect(store.getState().auth.token).toBe('session');
  });
});

describe('profil admin : double authentification', () => {
  const auth = { token: 'session', utilisateur: sessionAdmin.user, boutique: null };

  it('nouveaux codes de secours : code demandé, codes affichés', async () => {
    const user = userEvent.setup();
    monter(<SectionDeuxFacteurs />, '/admin/profil', auth);
    expect(screen.getByRole('heading', { name: 'Double authentification : activée' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nouveaux codes de secours' }));
    api.post.mockResolvedValueOnce({ data: { codes_secours: ['wxyz-2345'] } });
    await user.type(screen.getByLabelText('Code de votre application'), '123456');
    await user.click(screen.getByRole('button', { name: 'Générer de nouveaux codes' }));
    expect(await screen.findByText('wxyz-2345')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/2fa/codes-secours', { code: '123456' }, { silencieux: true });
  });

  it('désactiver : mot de passe + code, puis déconnexion vers la connexion', async () => {
    const user = userEvent.setup();
    const store = monter(<SectionDeuxFacteurs />, '/admin/profil', auth);
    await user.click(screen.getByRole('button', { name: 'Désactiver' }));
    api.post.mockResolvedValueOnce({ data: { message: 'Double authentification désactivée.' } });
    await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1');
    await user.type(screen.getByLabelText('Code de votre application'), '123456');
    await user.click(screen.getByRole('button', { name: 'Désactiver' }));
    expect(await screen.findByText('page connexion')).toBeInTheDocument();
    expect(store.getState().auth.token).toBeNull();
  });
});
