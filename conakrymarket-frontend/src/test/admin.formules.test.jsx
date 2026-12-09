import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import Formules from '../pages/admin/Formules';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const formule = (surcharge = {}) => ({
  id: 'f1', nom: 'Essentiel', prix_mensuel: 50000, prix_annuel: 500000, max_produits: 20,
  retirer_mention: false, domaine_perso: false, actif: true, ordre: 1, nb_boutiques: 3, ...surcharge,
});

describe('Formules (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le tableau des formules', async () => {
    api.get.mockResolvedValue({ data: { formules: [formule(), formule({ id: 'f2', nom: 'Pro', prix_mensuel: 120000, max_produits: null })] } });
    render(<Formules />);
    expect(await screen.findByText('Essentiel')).toBeInTheDocument();
    expect(screen.getByText('120 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('Illimité')).toBeInTheDocument();
  });

  it('un nombre maximum de produits laissé vide est envoyé comme null', async () => {
    api.get.mockResolvedValue({ data: { formules: [] } });
    api.post.mockResolvedValue({ data: { formule: formule({ nom: 'Pro' }) } });
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle formule' }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Prix mensuel (GNF)'), { target: { value: '100000' } });
    fireEvent.change(screen.getByLabelText('Prix annuel (GNF)'), { target: { value: '1000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/admin/formules',
      { nom: 'Pro', prix_mensuel: 100000, prix_annuel: 1000000, max_produits: null, retirer_mention: false, domaine_perso: false, actif: true, ordre: 0 },
      { silencieux: true }
    ));
  });

  it('un 409 DERNIERE_FORMULE_ACTIVE affiche le message de l\'API', async () => {
    api.get.mockResolvedValue({ data: { formules: [formule()] } });
    api.patch.mockRejectedValue(erreurApi(409, { code: 'DERNIERE_FORMULE_ACTIVE', message: 'Impossible de désactiver la dernière formule active.' }));
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
    fireEvent.click(screen.getByLabelText('Formule active'));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Impossible de désactiver la dernière formule active.')).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith('/admin/formules/f1', expect.objectContaining({ actif: false, max_produits: 20 }), { silencieux: true });
  });

  it('un 409 FORMULE_EXISTANTE affiche le message de l\'API à la création', async () => {
    api.get.mockResolvedValue({ data: { formules: [] } });
    api.post.mockRejectedValue(erreurApi(409, { code: 'FORMULE_EXISTANTE', message: 'Une formule porte déjà ce nom.' }));
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle formule' }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Prix mensuel (GNF)'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Prix annuel (GNF)'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Une formule porte déjà ce nom.')).toBeInTheDocument();
  });
});
