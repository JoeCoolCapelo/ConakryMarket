import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import api from '../services/api';
import authReducer from '../store/authSlice';
import BandeauConfirmationEmail from '../components/dashboard/BandeauConfirmationEmail';
import ConfirmerEmail from '../pages/ConfirmerEmail';
import { infosBoutique, monter, repondre, erreurApi } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const vendeur = (email_verifie) => ({ id: 'u1', nom: 'Awa', email: 'awa@mail.com', role: 'marchand', email_verifie });

const monterAvec = (element, { utilisateur = null, chemin = '/' } = {}) => {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { token: utilisateur ? 't' : null, utilisateur, boutique: null } },
  });
  render(<Provider store={store}><MemoryRouter initialEntries={[chemin]}>{element}</MemoryRouter></Provider>);
  return store;
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe('bandeau « Confirmez votre adresse » du tableau de bord', () => {
  it('vendeur non confirmé : bandeau, renvoi de l’email', async () => {
    api.get.mockResolvedValue({ data: { user: vendeur(false) } });
    api.post.mockResolvedValue({ data: { message: 'Email de confirmation envoyé.' } });
    monterAvec(<BandeauConfirmationEmail />, { utilisateur: vendeur(false) });
    expect(screen.getByText(/pour publier votre boutique/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: "Renvoyer l'email" }));
    expect(await screen.findByText(/Email envoyé à awa@mail.com/)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/renvoyer-confirmation', null, { silencieux: true });
  });

  it('renvoi trop tôt : affiche le message du serveur', async () => {
    api.get.mockResolvedValue({ data: { user: vendeur(false) } });
    api.post.mockRejectedValue(erreurApi(429, { message: 'Un email vient d’être envoyé. Patientez.' }));
    monterAvec(<BandeauConfirmationEmail />, { utilisateur: vendeur(false) });
    fireEvent.click(screen.getByRole('button', { name: "Renvoyer l'email" }));
    expect(await screen.findByText('Un email vient d’être envoyé. Patientez.')).toBeInTheDocument();
  });

  it('confirmé ailleurs entre-temps : le bandeau disparaît après relecture du compte', async () => {
    api.get.mockResolvedValue({ data: { user: vendeur(true) } });
    const store = monterAvec(<BandeauConfirmationEmail />, { utilisateur: vendeur(false) });
    await waitFor(() => expect(screen.queryByText(/pour publier votre boutique/)).toBeNull());
    expect(store.getState().auth.utilisateur.email_verifie).toBe(true);
  });

  it('compte confirmé ou ancien compte sans l’information : pas de bandeau', () => {
    monterAvec(<BandeauConfirmationEmail />, { utilisateur: vendeur(true) });
    monterAvec(<BandeauConfirmationEmail />, { utilisateur: { ...vendeur(undefined) } });
    expect(screen.queryByText(/pour publier votre boutique/)).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('page /confirmer-email', () => {
  it('lien valide : « Adresse confirmée », le compte connecté est mis à jour', async () => {
    api.post.mockResolvedValue({ data: { message: 'Adresse email confirmée : votre boutique est maintenant visible.' } });
    const store = monterAvec(<ConfirmerEmail />, { utilisateur: vendeur(false), chemin: '/confirmer-email#jeton_ABC-123' });
    expect(await screen.findByRole('heading', { name: 'Adresse confirmée' })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/confirmer-email', { jeton: 'jeton_ABC-123' }, { silencieux: true });
    expect(store.getState().auth.utilisateur.email_verifie).toBe(true);
    expect(screen.getByRole('link', { name: 'Ouvrir mon tableau de bord' })).toHaveAttribute('href', '/dashboard');
  });

  it('lien déjà utilisé ou expiré : message clair, sans connexion propose de se connecter', async () => {
    api.post.mockRejectedValue(erreurApi(400, { code: 'LIEN_INVALIDE' }));
    monterAvec(<ConfirmerEmail />, { chemin: '/confirmer-email#vieux' });
    expect(await screen.findByRole('heading', { name: "Ce lien n'est plus valable" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion');
  });

  it('sans jeton : lien invalide, aucun appel', () => {
    monterAvec(<ConfirmerEmail />, { chemin: '/confirmer-email' });
    expect(screen.getByRole('heading', { name: "Ce lien n'est plus valable" })).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('vitrine d’une boutique en préparation', () => {
  it('le client voit « Boutique en préparation »', async () => {
    repondre({ '/vitrine/x': infosBoutique({ disponible: false, en_preparation: true }) });
    monter('/b/x');
    expect(await screen.findByRole('heading', { name: 'Boutique en préparation' })).toBeInTheDocument();
    expect(screen.getByText(/ouvre très bientôt/)).toBeInTheDocument();
    expect(screen.queryByText(/temporairement indisponible/)).toBeNull();
  });
});
