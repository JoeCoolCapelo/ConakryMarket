import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import Categories from '../pages/dashboard/Categories';
import { erreurApi, repondreGet } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const liste = () => ({
  categories: [
    { id: 'c1', nom: 'Robes', ordre: 0, nb_produits: 2 },
    { id: 'c2', nom: 'Sacs', ordre: 1, nb_produits: 0 },
  ],
});

describe('Categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    repondreGet(api, { '/marchand/categories': liste() });
  });

  it('une suppression refusée (409) affiche le message de l\'API et laisse la liste inchangée', async () => {
    api.delete.mockRejectedValue(erreurApi(409, { code: 'CATEGORIE_UTILISEE', message: 'Cette catégorie contient des produits.' }));
    render(<Categories />);
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer Robes' }));
    expect(await screen.findByText('Cette catégorie contient des produits.')).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith('/marchand/categories/c1', { silencieux: true });
    expect(screen.getByText('Robes')).toBeInTheDocument();
    expect(screen.getByText('Sacs')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('crée une catégorie à la fin de la liste', async () => {
    api.post.mockResolvedValue({ data: { categorie: { id: 'c3' } } });
    render(<Categories />);
    await screen.findByText('Robes');
    fireEvent.change(screen.getByLabelText('Nom de la catégorie'), { target: { value: 'Chaussures' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/marchand/categories', { nom: 'Chaussures', ordre: 2 }, { silencieux: true }));
  });

  it('monter une catégorie renumérote l\'ordre', async () => {
    api.patch.mockResolvedValue({ data: {} });
    render(<Categories />);
    fireEvent.click(await screen.findByRole('button', { name: 'Monter Sacs' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch).toHaveBeenCalledWith('/marchand/categories/c2', { ordre: 0 }, { silencieux: true });
    expect(api.patch).toHaveBeenCalledWith('/marchand/categories/c1', { ordre: 1 }, { silencieux: true });
  });

  it('renomme une catégorie', async () => {
    api.patch.mockResolvedValue({ data: {} });
    render(<Categories />);
    fireEvent.click(await screen.findByRole('button', { name: 'Renommer Robes' }));
    fireEvent.change(screen.getByLabelText('Nouveau nom'), { target: { value: 'Tenues' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/categories/c1', { nom: 'Tenues' }, { silencieux: true }));
  });
});
