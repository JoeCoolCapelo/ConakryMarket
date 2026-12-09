import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import api from '../services/api';
import Reglages from '../pages/admin/Reglages';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const ids = (n) => Array.from({ length: n }, (_, i) => `id-${i + 1}`);
const reglages = (vitrines) => ({
  reglages: { duree_essai_jours: 14, seuil_alerte_jours: 7, numero_orange_money_plateforme: '+224620000000', boutiques_vitrines: vitrines },
});
const boutique = (id, nom = `Boutique ${id}`) => ({ id, nom, slug: id, ville: 'Conakry', statut: 'active', proprietaire: { email: 'x@example.com' } });

// GET /admin/reglages, GET /admin/boutiques/:id (noms des vitrines) et GET /admin/boutiques (recherche).
const servir = (vitrines, resultatsRecherche = []) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/admin/reglages') return { data: reglages(vitrines) };
    if (url === '/admin/boutiques') return { data: { boutiques: resultatsRecherche, total: resultatsRecherche.length, page: 1, par_page: 20 } };
    const id = url.split('/').pop();
    return { data: { boutique: boutique(id) } };
  });
};

const chercher = async (texte) => {
  fireEvent.change(await screen.findByLabelText('Rechercher une boutique à mettre en vitrine'), { target: { value: texte } });
  fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
};

describe('Reglages (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('une 13e boutique vitrine ne peut pas être ajoutée', async () => {
    servir(ids(12), [boutique('nouvelle', 'Nouvelle boutique')]);
    render(<Reglages />);
    await screen.findByText('Boutique id-12');
    await chercher('nouv');
    const resultat = (await screen.findByText('Nouvelle boutique')).closest('li');
    expect(within(resultat).getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    expect(screen.getByText(/12 boutiques vitrines au maximum/)).toBeInTheDocument();
  });

  it('ajoute une boutique trouvée, la réordonne puis enregistre les identifiants dans l\'ordre', async () => {
    servir(['id-1', 'id-2'], [boutique('id-3', 'Troisième')]);
    api.patch.mockResolvedValue({ data: reglages(['id-3', 'id-1', 'id-2']) });
    render(<Reglages />);
    await screen.findByText('Boutique id-2');
    await chercher('troi');
    fireEvent.click(within((await screen.findByText('Troisième')).closest('li')).getByRole('button', { name: 'Ajouter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Monter Troisième' }));
    fireEvent.click(screen.getByRole('button', { name: 'Monter Troisième' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith(
      '/admin/reglages',
      { duree_essai_jours: 14, seuil_alerte_jours: 7, numero_orange_money_plateforme: '+224620000000', boutiques_vitrines: ['id-3', 'id-1', 'id-2'] },
      { silencieux: true }
    ));
  });

  it('retire une boutique vitrine', async () => {
    servir(['id-1', 'id-2']);
    api.patch.mockResolvedValue({ data: reglages(['id-2']) });
    render(<Reglages />);
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer Boutique id-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/reglages', expect.objectContaining({ boutiques_vitrines: ['id-2'] }), { silencieux: true }));
  });
});
