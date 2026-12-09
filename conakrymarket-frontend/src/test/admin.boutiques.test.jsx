import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import api from '../services/api';
import Boutiques from '../pages/admin/Boutiques';
import BoutiqueFiche from '../pages/admin/BoutiqueFiche';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const FUTUR = { v7_startTransition: true, v7_relativeSplatPath: true };

const Lieu = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="lieu">{pathname + search}</p>;
};

const ligne = (surcharge = {}) => ({
  id: 'b1', nom: 'Chez Fanta', slug: 'chez-fanta', ville: 'Conakry', statut: 'active', bloquee_par_admin: false,
  formule: { id: 'f1', nom: 'Essentiel' }, proprietaire: { id: 'u1', nom: 'Fanta', email: 'fanta@example.com', telephone: '+224620000000' },
  nb_produits: 4, nb_commandes: 2, cree_le: '2026-11-01T10:00:00.000Z', ...surcharge,
});

describe('Boutiques (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  const monter = (chemin = '/admin/boutiques') => render(
    <MemoryRouter initialEntries={[chemin]} future={FUTUR}>
      <Routes><Route path="/admin/boutiques" element={<><Boutiques /><Lieu /></>} /></Routes>
    </MemoryRouter>
  );

  it('le filtre « Bloquée » met ?statut=bloquee dans l\'URL et interroge l\'API avec ce statut', async () => {
    api.get.mockResolvedValue({ data: { boutiques: [ligne()], total: 1, page: 1, par_page: 20 } });
    monter();
    await screen.findByText('Chez Fanta');
    expect(api.get).toHaveBeenLastCalledWith('/admin/boutiques', { params: { page: 1 } });
    fireEvent.click(screen.getByRole('button', { name: 'Bloquée' }));
    await waitFor(() => expect(screen.getByTestId('lieu')).toHaveTextContent('/admin/boutiques?statut=bloquee'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/admin/boutiques', { params: { statut: 'bloquee', page: 1 } }));
  });

  it('la recherche est envoyée sous le paramètre q et chaque ligne ouvre la vitrine dans un nouvel onglet', async () => {
    api.get.mockResolvedValue({ data: { boutiques: [ligne()], total: 1, page: 1, par_page: 20 } });
    monter();
    const vitrine = await screen.findByRole('link', { name: 'Ouvrir la vitrine' });
    expect(vitrine).toHaveAttribute('href', '/b/chez-fanta');
    expect(vitrine).toHaveAttribute('target', '_blank');
    fireEvent.change(screen.getByLabelText('Rechercher une boutique'), { target: { value: 'fanta' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/admin/boutiques', { params: { q: 'fanta', page: 1 } }));
  });
});

const fiche = (surcharge = {}) => ({
  boutique: {
    ...ligne(), logo_url: null, description: 'Mode', telephone: '+224620000000', whatsapp: null, adresse: null,
    motif_blocage: null, bloquee_le: null, reactivee_le: null,
    stats: { nb_produits: 4, nb_categories: 1, nb_commandes: 2, nb_clients: 2, chiffre_affaires: 300000 },
    abonnements: [], ...surcharge,
  },
});

describe('BoutiqueFiche (admin)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  const monter = () => render(
    <MemoryRouter initialEntries={['/admin/boutiques/b1']} future={FUTUR}>
      <Routes><Route path="/admin/boutiques/:id" element={<BoutiqueFiche />} /></Routes>
    </MemoryRouter>
  );

  it('un motif de 2 caractères désactive « Bloquer » ; un motif valide appelle bloquer(id, { motif })', async () => {
    api.get.mockResolvedValue({ data: fiche() });
    api.post.mockResolvedValue({ data: { boutique: { id: 'b1', bloquee_par_admin: true, motif_blocage: 'Fraude', bloquee_le: '2026-12-09T10:00:00.000Z', statut: 'bloquee' } } });
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Bloquer la boutique' }));
    const fenetre = screen.getByRole('dialog');
    const bloquer = within(fenetre).getByRole('button', { name: 'Bloquer' });
    fireEvent.change(within(fenetre).getByLabelText('Motif du blocage'), { target: { value: 'ab' } });
    expect(bloquer).toBeDisabled();
    fireEvent.change(within(fenetre).getByLabelText('Motif du blocage'), { target: { value: 'Fraude' } });
    expect(bloquer).toBeEnabled();
    fireEvent.click(bloquer);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/boutiques/b1/bloquer', { motif: 'Fraude' }, { silencieux: true }));
    expect(await screen.findByRole('button', { name: 'Débloquer' })).toBeInTheDocument();
  });

  it('« Débloquer » demande une confirmation puis appelle l\'API', async () => {
    api.get.mockResolvedValue({ data: fiche({ bloquee_par_admin: true, statut: 'bloquee', motif_blocage: 'Fraude' }) });
    api.post.mockResolvedValue({ data: { boutique: { id: 'b1', bloquee_par_admin: false, motif_blocage: null, bloquee_le: null, statut: 'active' } } });
    window.confirm.mockReturnValueOnce(false);
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Débloquer' }));
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Débloquer' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/boutiques/b1/debloquer', {}, { silencieux: true }));
    expect(await screen.findByRole('button', { name: 'Bloquer la boutique' })).toBeInTheDocument();
  });

  it('une erreur de l\'API est affichée dans la fenêtre de blocage', async () => {
    api.get.mockResolvedValue({ data: fiche() });
    api.post.mockRejectedValue(erreurApi(404, { code: 'BOUTIQUE_INTROUVABLE', message: 'Boutique introuvable.' }));
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Bloquer la boutique' }));
    const fenetre = screen.getByRole('dialog');
    fireEvent.change(within(fenetre).getByLabelText('Motif du blocage'), { target: { value: 'Fraude' } });
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Bloquer' }));
    expect(await within(fenetre).findByText('Boutique introuvable.')).toBeInTheDocument();
  });
});
