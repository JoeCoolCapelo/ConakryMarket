import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import api from '../services/api';
import authReducer from '../store/authSlice';
import cartReducer from '../store/cartSlice';
import VitrineLayout from '../layouts/VitrineLayout';
import Navbar from '../components/Navbar';
import { infosBoutique } from './vitrineHelpers';
import { boutiqueApi, monterDashboard, repondreGet } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const marchand = (boutique) => ({ token: 't', utilisateur: { role: 'marchand', nom: 'Awa' }, boutique });

const monterVitrine = (auth) => {
  const store = configureStore({ reducer: { auth: authReducer, cart: cartReducer }, preloadedState: { auth } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/b/chez-awa']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/b/:slug" element={<VitrineLayout />}>
            <Route index element={<div>Page accueil</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

const repondre = (routes) => {
  api.get.mockImplementation(async (url) => {
    if (!(url in routes)) throw new Error(`URL inattendue ${url}`);
    return { data: routes[url] };
  });
};

describe('Navigation du propriétaire', () => {
  beforeEach(() => vi.clearAllMocks());

  it('vitrine : le propriétaire voit « Retour à ma gestion », mais aucun lien vers la plateforme', async () => {
    repondre({ '/vitrine/chez-awa': infosBoutique() });
    monterVitrine(marchand({ slug: 'chez-awa' }));
    await screen.findByText('Page accueil');
    expect(screen.getByRole('link', { name: /Retour à ma gestion/ })).toHaveAttribute('href', '/dashboard');
    expect(document.querySelectorAll('a[href="/"]')).toHaveLength(0);
    expect(screen.getByText('Visible par vous seul')).toBeInTheDocument();
  });

  it('vitrine : l\'onglet prend le nom de la boutique, et le reprend en la quittant', async () => {
    document.title = 'ConakryMarket';
    repondre({ '/vitrine/chez-awa': infosBoutique() });
    monterVitrine({ token: null, utilisateur: null, boutique: null });
    await screen.findByText('Page accueil');
    expect(document.title).toBe('Chez Awa');
  });

  it('vitrine : un visiteur ne voit pas la barre du propriétaire', async () => {
    repondre({ '/vitrine/chez-awa': infosBoutique() });
    monterVitrine({ token: null, utilisateur: null, boutique: null });
    await screen.findByText('Page accueil');
    expect(screen.queryByText(/Retour à ma gestion/)).not.toBeInTheDocument();
  });

  it('vitrine : le marchand d\'une autre boutique ne la voit pas', async () => {
    repondre({ '/vitrine/chez-awa': infosBoutique() });
    monterVitrine(marchand({ slug: 'autre-boutique' }));
    await screen.findByText('Page accueil');
    expect(screen.queryByText(/Retour à ma gestion/)).not.toBeInTheDocument();
  });

  it('vitrine après rechargement : la boutique du marchand est redemandée sans redirection', async () => {
    repondre({ '/vitrine/chez-awa': infosBoutique(), '/marchand/boutique': { boutique: { slug: 'chez-awa' } } });
    monterVitrine(marchand(null));
    expect(await screen.findByRole('link', { name: /Retour à ma gestion/ })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/marchand/boutique', { silencieux: true, sansRedirection: true });
  });

  it('gestion : liens Accueil et Voir ma boutique dans l\'en-tête, dans le même onglet', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', [<Route key="i" index element={<div>Page accueil</div>} />]);
    const liens = within(await screen.findByRole('navigation', { name: 'Liens rapides' }));
    await waitFor(() => expect(liens.getByRole('link', { name: /Voir ma boutique/ })).toHaveAttribute('href', '/b/chez-fanta'));
    expect(liens.getByRole('link', { name: /Accueil/ })).toHaveAttribute('href', '/');
    const barre = within(screen.getAllByRole('navigation', { name: 'Navigation du dashboard' })[0]);
    expect(barre.getByRole('link', { name: /Voir ma boutique/ })).not.toHaveAttribute('target');
    expect(barre.getByRole('link', { name: /Accueil ConakryMarket/ })).toHaveAttribute('href', '/');
  });

  it('accueil : le marchand connecté a un lien « Ma boutique »', () => {
    const store = configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: marchand({ slug: 'chez-awa' }) } });
    render(
      <Provider store={store}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Navbar /></MemoryRouter>
      </Provider>
    );
    expect(screen.getByRole('link', { name: 'Ma boutique' })).toHaveAttribute('href', '/b/chez-awa');
    expect(screen.getByRole('link', { name: 'Mon espace' })).toHaveAttribute('href', '/dashboard');
  });
});
