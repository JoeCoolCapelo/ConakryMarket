import React from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import DashboardLayout from '../layouts/DashboardLayout';

export const erreurApi = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

export const boutiqueApi = (surcharge = {}) => ({
  boutique: { slug: 'chez-fanta', nom: 'Chez Fanta', logo_url: null },
  lien: '/b/chez-fanta',
  formule: { nom: 'Essentiel', max_produits: 20 },
  moyens_paiement: [],
  compteurs: { commandes_nouvelles: 0, produits: 0 },
  ...surcharge,
});

// `routes` : { chemin: réponse | Error } pour GET ; l'en-tête X-Abonnement-Alerte vaut `alerte` pour /marchand/boutique.
export const repondreGet = (api, routes, alerte) => {
  api.get.mockImplementation(async (url) => {
    if (!(url in routes)) throw new Error(`URL inattendue ${url}`);
    const r = routes[url];
    if (r instanceof Error) throw r;
    return { data: r, headers: url === '/marchand/boutique' && alerte !== undefined ? { 'x-abonnement-alerte': String(alerte) } : {} };
  });
};

// Monte `pages` (éléments de route sous /dashboard) dans le vrai DashboardLayout.
export const monterDashboard = (chemin, pages, boutiqueStore = { id: 'b1', slug: 'chez-fanta' }) => {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { token: 't', utilisateur: { role: 'marchand', nom: 'Fanta' }, boutique: boutiqueStore } },
  });
  const { unmount } = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[chemin]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/dashboard" element={<DashboardLayout />}>
            {pages}
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return { store, unmount };
};
