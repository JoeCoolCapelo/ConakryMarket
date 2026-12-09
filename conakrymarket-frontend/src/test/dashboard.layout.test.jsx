import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, useOutletContext } from 'react-router-dom';
import api from '../services/api';
import GuideDemarrage from '../components/dashboard/GuideDemarrage';
import { boutiqueApi, monterDashboard, repondreGet } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const accueil = [<Route key="i" index element={<div>Page accueil</div>} />, <Route key="p" path="produits" element={<div>Page produits</div>} />];
const ecrire = vi.fn();
const GuidePartage = () => {
  const { lienPartage } = useOutletContext();
  return <div>partage:{lienPartage ? 'oui' : 'non'}</div>;
};

describe('DashboardLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ecrire.mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: ecrire }, configurable: true });
  });

  it('affiche le bandeau d\'alerte avec le nombre de jours', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() }, 3);
    monterDashboard('/dashboard', accueil);
    expect(await screen.findByText(/se termine dans 3 jours/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Renouveler' })).toHaveAttribute('href', '/dashboard/abonnement');
  });

  it('sans alerte, aucun bandeau', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    await screen.findByRole('button', { name: /copier/i });
    expect(screen.queryByText(/se termine dans/)).not.toBeInTheDocument();
  });

  it('« Copier mon lien » écrit <origin>/b/<slug> dans le presse-papiers et mémorise le partage', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    fireEvent.click(await screen.findByRole('button', { name: /copier/i }));
    await waitFor(() => expect(ecrire).toHaveBeenCalledWith('http://localhost:3000/b/chez-fanta'));
    await waitFor(() => expect(localStorage.getItem('lien-partage:chez-fanta')).toBe('1'));
  });

  it('après un rechargement (store sans boutique), le partage mémorisé reste connu', async () => {
    localStorage.setItem('lien-partage:chez-fanta', '1');
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', <Route index element={<GuidePartage />} />, null);
    expect(await screen.findByText('partage:oui')).toBeInTheDocument();
  });

  it('recharge la boutique à chaque changement de page', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    expect(api.get).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('link', { name: 'Produits' }));
    await screen.findByText('Page produits');
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(api.get).toHaveBeenCalledWith('/marchand/boutique');
  });
});

const rendre = (ui) => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>);

describe('GuideDemarrage', () => {
  const etape = (texte) => screen.getByText(texte, { exact: false }).closest('li');

  it('coche les étapes selon les données : logo fait, catégorie à faire', () => {
    rendre(<GuideDemarrage logo="https://exemple.test/logo.png" nbCategories={0} nbProduits={0} lienPartage={false} />);
    expect(etape('logo')).toHaveAttribute('data-fait', 'true');
    expect(etape('catégorie')).toHaveAttribute('data-fait', 'false');
    expect(etape('produit')).toHaveAttribute('data-fait', 'false');
    expect(etape('Partagez')).toHaveAttribute('data-fait', 'false');
  });

  it('disparaît quand toutes les étapes sont faites', () => {
    rendre(<GuideDemarrage logo="x" nbCategories={1} nbProduits={2} lienPartage />);
    expect(screen.queryByText('Pour bien démarrer')).not.toBeInTheDocument();
  });
});
