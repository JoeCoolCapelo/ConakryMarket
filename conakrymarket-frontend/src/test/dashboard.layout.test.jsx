import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, useOutletContext } from 'react-router-dom';
import api from '../services/api';
import GuideDemarrage from '../components/dashboard/GuideDemarrage';
import { boutiqueApi, erreurApi, monterDashboard, repondreGet } from './dashboardHelpers';
import { initiales } from '../components/MenuProfil';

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

  it('après un rechargement (store sans boutique, GET /boutique sans id), le partage reste mémorisé', async () => {
    const pages = <Route index element={<GuidePartage />} />;
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    // Session ouverte : le store contient la boutique avec son id ; le marchand copie son lien.
    const session = monterDashboard('/dashboard', pages);
    expect(await screen.findByText('partage:non')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /copier/i }));
    expect(await screen.findByText('partage:oui')).toBeInTheDocument();
    session.unmount();
    // Rechargement : le store n'est pas persisté, GET /boutique ne renvoie que le slug.
    monterDashboard('/dashboard', pages, null);
    expect(await screen.findByText('partage:oui')).toBeInTheDocument();
  });

  it('menu Profil en haut : initiales et nom, puis « Mon profil » et « Déconnexion » ; Échap le ferme', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    const bouton = screen.getByRole('button', { name: 'Profil de Fanta' });
    expect(bouton).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(bouton);
    const menu = screen.getByRole('menu', { name: 'Menu du profil' });
    expect(screen.getByRole('menuitem', { name: 'Mon profil' })).toHaveAttribute('href', '/dashboard/profil');
    expect(screen.getByRole('menuitem', { name: 'Déconnexion' })).toBeInTheDocument();
    expect(menu).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(bouton).toHaveFocus();
  });

  it('Profil quitte la barre latérale (il est dans le menu du haut)', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    const barre = screen.getByRole('navigation', { name: 'Navigation du dashboard' });
    expect(barre.querySelector('a[href="/dashboard/profil"]')).toBeNull();
  });

  it('le menu latéral se réduit aux icônes et s\'agrandit ; le choix est retenu sur l\'appareil', async () => {
    localStorage.removeItem('cm:barre-laterale:dashboard');
    repondreGet(api, { '/marchand/boutique': boutiqueApi({ compteurs: { commandes_nouvelles: 2, produits: 0 } }) });
    const { unmount } = monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    const barre = () => document.getElementById('barre-laterale');
    expect(barre().className).toContain('w-64');
    fireEvent.click(screen.getByRole('button', { name: 'Réduire le menu' }));
    expect(barre().className).toContain('w-[76px]');
    expect(localStorage.getItem('cm:barre-laterale:dashboard')).toBe('cachee');
    // Réduit : les onglets restent là (icônes), libellés en info-bulle et pour les lecteurs d'écran, badge conservé.
    const nav = within(barre()).getByRole('navigation', { name: 'Navigation du dashboard' });
    const produits = within(nav).getByRole('link', { name: 'Produits' });
    expect(produits).toHaveAttribute('title', 'Produits');
    expect(within(produits).getByText('Produits')).toHaveClass('sr-only');
    expect(within(nav).getByLabelText('2 nouvelles commandes')).toBeInTheDocument();
    unmount();
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    expect(barre().className).toContain('w-[76px]');
    const agrandir = screen.getByRole('button', { name: 'Agrandir le menu' });
    expect(agrandir).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(agrandir);
    expect(barre().className).toContain('w-64');
    expect(localStorage.getItem('cm:barre-laterale:dashboard')).toBeNull();
  });

  it('initiales : deux mots -> deux lettres, un mot -> une, vide -> ?', () => {
    expect(initiales('awa  camara diallo')).toBe('AD');
    expect(initiales('Fanta')).toBe('F');
    expect(initiales('')).toBe('?');
  });

  it('badge des nouvelles commandes sur le lien Commandes, masqué à 0', async () => {
    repondreGet(api, { '/marchand/boutique': boutiqueApi({ compteurs: { commandes_nouvelles: 3, produits: 0 } }) });
    const { unmount } = monterDashboard('/dashboard', accueil);
    expect(await screen.findByLabelText('3 nouvelles commandes')).toBeInTheDocument();
    unmount();
    repondreGet(api, { '/marchand/boutique': boutiqueApi() });
    monterDashboard('/dashboard', accueil);
    await screen.findByText('Page accueil');
    expect(screen.queryByLabelText(/nouvelle/)).not.toBeInTheDocument();
  });

  it('échec 5xx de GET /boutique : message avec « Réessayer » qui recharge', async () => {
    api.get.mockRejectedValueOnce(erreurApi(500, { message: 'boom' }));
    api.get.mockResolvedValue({ data: boutiqueApi(), headers: {} });
    monterDashboard('/dashboard', accueil);
    expect(await screen.findByText(/Impossible de charger votre boutique/)).toBeInTheDocument();
    expect(screen.queryByText('Page accueil')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Page accueil')).toBeInTheDocument();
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
