import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import { RouteMarchand, RouteAdmin, cibleApresConnexion } from '../routes/Gardes';

const Lieu = ({ nom }) => {
  const { pathname, search } = useLocation();
  return <p>{nom}:{pathname}{search}</p>;
};

const monter = (chemin, auth) => {
  const store = configureStore({ reducer: { auth: authReducer }, preloadedState: { auth } });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[chemin]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/dashboard" element={<RouteMarchand><Lieu nom="dashboard" /></RouteMarchand>} />
          <Route path="/admin" element={<RouteAdmin><Lieu nom="admin" /></RouteAdmin>} />
          <Route path="/connexion" element={<Lieu nom="connexion" />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

const visiteur = { token: null, utilisateur: null, boutique: null };
const comme = (role) => ({ token: 't', utilisateur: { role }, boutique: null });

describe('gardes de route', () => {
  it('visiteur sur /dashboard → /connexion?retour=%2Fdashboard', () => {
    monter('/dashboard', visiteur);
    expect(screen.getByText('connexion:/connexion?retour=%2Fdashboard')).toBeInTheDocument();
  });

  it('admin sur /dashboard → /admin', () => {
    monter('/dashboard', comme('admin'));
    expect(screen.getByText('admin:/admin')).toBeInTheDocument();
  });

  it('marchand sur /admin → /dashboard', () => {
    monter('/admin', comme('marchand'));
    expect(screen.getByText('dashboard:/dashboard')).toBeInTheDocument();
  });

  it('marchand sur /dashboard : accès', () => {
    monter('/dashboard', comme('marchand'));
    expect(screen.getByText('dashboard:/dashboard')).toBeInTheDocument();
  });

  it('cibleApresConnexion ne suit retour que dans l\'espace du rôle', () => {
    expect(cibleApresConnexion('/dashboard/produits', 'marchand')).toBe('/dashboard/produits');
    expect(cibleApresConnexion('/admin/boutiques', 'marchand')).toBe('/dashboard');
    expect(cibleApresConnexion('//evil.com', 'marchand')).toBe('/dashboard');
    expect(cibleApresConnexion('/dashboard/\\evil.com', 'marchand')).toBe('/dashboard');
    expect(cibleApresConnexion('/dashboard/\tx', 'marchand')).toBe('/dashboard');
    expect(cibleApresConnexion(null, 'admin')).toBe('/admin');
  });
});
