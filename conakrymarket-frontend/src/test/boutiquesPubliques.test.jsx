import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import Boutiques from '../pages/Boutiques';

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }));

const carte = (n) => ({ nom: `Boutique ${n}`, slug: `b${n}`, logo_url: null, banniere_url: null, couleur_principale: '#ea580c', description: null, ville: 'Conakry' });
const monter = (chemin = '/boutiques') => render(
  <MemoryRouter initialEntries={[chemin]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes><Route path="/boutiques" element={<Boutiques />} /></Routes>
  </MemoryRouter>,
);

describe('page « Toutes les boutiques »', () => {
  beforeEach(() => vi.clearAllMocks());

  it('liste les boutiques, chacune menant à sa boutique, avec le total', async () => {
    api.get.mockResolvedValue({ data: { boutiques: [carte(1), carte(2)], total: 2, page: 1, par_page: 24 } });
    monter();
    expect(await screen.findByRole('link', { name: /Boutique 1/ })).toHaveAttribute('href', '/b/b1');
    expect(screen.getByText('2 boutiques')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/public/boutiques', { params: { page: 1, par_page: 24 } });
  });

  it('la recherche passe dans l’URL et revient à la première page', async () => {
    api.get.mockResolvedValue({ data: { boutiques: [carte(3)], total: 30, page: 2, par_page: 24 } });
    monter('/boutiques?page=2');
    await screen.findByText('Page 2 sur 2');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher une boutique' }), { target: { value: ' kindia ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/public/boutiques', { params: { q: 'kindia', page: 1, par_page: 24 } }));
  });

  it('aucun résultat ou erreur : un message clair', async () => {
    api.get.mockResolvedValueOnce({ data: { boutiques: [], total: 0, page: 1, par_page: 24 } });
    const { unmount } = monter('/boutiques?q=zzz');
    expect(await screen.findByText('Aucune boutique ne correspond à cette recherche.')).toBeInTheDocument();
    unmount();
    api.get.mockRejectedValueOnce(new Error('réseau'));
    monter();
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les boutiques');
  });
});
