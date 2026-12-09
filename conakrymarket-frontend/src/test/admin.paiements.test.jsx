import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import Paiements from '../pages/admin/Paiements';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const demande = (id, surcharge = {}) => ({
  id, boutique: { id: `b-${id}`, nom: `Boutique ${id}`, slug: `boutique-${id}` }, formule: { id: 'f1', nom: 'Essentiel' },
  duree: 'mensuel', montant: 50000, reference: `REF-${id}`, note: null, note_admin: null, statut: 'en_attente',
  date_debut: null, date_fin: null, cree_le: '2026-12-01T10:00:00.000Z', reference_deja_utilisee: false, ...surcharge,
});
const liste = (...abonnements) => ({ data: { abonnements, total: abonnements.length, page: 1, par_page: 20 } });

const monter = () => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Paiements /></MemoryRouter>);
const ligneDe = (nom) => screen.getByText(nom).closest('li');

describe('Paiements (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le badge « Référence déjà utilisée » pour la ligne concernée seulement', async () => {
    api.get.mockResolvedValue(liste(demande('a1', { reference_deja_utilisee: true }), demande('a2')));
    monter();
    await screen.findByText('Boutique a1');
    expect(api.get).toHaveBeenCalledWith('/admin/abonnements', { params: { statut: 'en_attente', page: 1 } });
    expect(within(ligneDe('Boutique a1')).getByText('Référence déjà utilisée')).toBeInTheDocument();
    expect(within(ligneDe('Boutique a2')).queryByText('Référence déjà utilisée')).not.toBeInTheDocument();
  });

  it('« Refuser » sans motif n\'appelle pas l\'API ; avec un motif elle envoie la note', async () => {
    api.get.mockResolvedValue(liste(demande('a1')));
    api.post.mockResolvedValue({ data: { abonnement: { id: 'a1' } } });
    monter();
    await screen.findByText('Boutique a1');
    fireEvent.click(within(ligneDe('Boutique a1')).getByRole('button', { name: 'Refuser' }));
    const fenetre = screen.getByRole('dialog');
    const confirmer = within(fenetre).getByRole('button', { name: 'Confirmer le refus' });
    expect(confirmer).toBeDisabled();
    fireEvent.click(confirmer);
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.change(within(fenetre).getByLabelText('Motif du refus'), { target: { value: 'Paiement introuvable' } });
    fireEvent.click(confirmer);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/abonnements/a1/refuser', { note: 'Paiement introuvable' }, { silencieux: true }));
  });

  it('« Valider » accepte une note facultative', async () => {
    api.get.mockResolvedValue(liste(demande('a1')));
    api.post.mockResolvedValue({ data: { abonnement: { id: 'a1' } } });
    monter();
    await screen.findByText('Boutique a1');
    fireEvent.click(within(ligneDe('Boutique a1')).getByRole('button', { name: 'Valider' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer la validation' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/abonnements/a1/valider', {}, { silencieux: true }));
  });

  it('dernière demande de la page 2 traitée : retour à la page 1', async () => {
    const page = (n, ...abonnements) => ({ data: { abonnements, total: 21, page: n, par_page: 20 } });
    api.get.mockImplementation(async (url, { params }) => {
      if (params.page === 1) return page(1, demande('a1'));
      // Page 2 : une demande tant qu'elle n'est pas traitée, vide ensuite.
      return api.post.mock.calls.length ? page(2) : page(2, demande('b1'));
    });
    api.post.mockResolvedValue({ data: { abonnement: { id: 'b1' } } });
    monter();
    await screen.findByText('Boutique a1');
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await screen.findByText('Boutique b1');
    fireEvent.click(within(ligneDe('Boutique b1')).getByRole('button', { name: 'Valider' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer la validation' }));
    expect(await screen.findByText('Boutique a1')).toBeInTheDocument();
    expect(screen.getByText('Page 1 sur 2')).toBeInTheDocument();
  });

  it('un 409 DEMANDE_DEJA_TRAITEE recharge la liste et affiche le message', async () => {
    api.get.mockResolvedValueOnce(liste(demande('a1'))).mockResolvedValueOnce(liste());
    api.post.mockRejectedValue(erreurApi(409, { code: 'DEMANDE_DEJA_TRAITEE', message: 'Cette demande a déjà été traitée.' }));
    monter();
    await screen.findByText('Boutique a1');
    fireEvent.click(within(ligneDe('Boutique a1')).getByRole('button', { name: 'Valider' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer la validation' }));
    expect(await screen.findByText('Cette demande a déjà été traitée.')).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Boutique a1')).not.toBeInTheDocument());
  });

  it('les onglets Validés et Refusés interrogent l\'API avec le bon statut et sans actions', async () => {
    api.get.mockResolvedValue(liste(demande('a1', { statut: 'valide' })));
    monter();
    await screen.findByText('Boutique a1');
    fireEvent.click(screen.getByRole('tab', { name: 'Validés' }));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/admin/abonnements', { params: { statut: 'valide', page: 1 } }));
    await screen.findByText('Boutique a1');
    expect(screen.queryByRole('button', { name: 'Valider' })).not.toBeInTheDocument();
  });
});
