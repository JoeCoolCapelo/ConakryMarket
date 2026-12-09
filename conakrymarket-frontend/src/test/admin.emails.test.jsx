import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import Emails from '../pages/admin/Emails';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const notif = (id, surcharge = {}) => ({
  id, type: 'abonnement_valide', destinataire: `${id}@example.com`, sujet: `Sujet ${id}`, statut: 'echec', tentatives: 5,
  erreur: 'SMTP indisponible', cree_le: '2026-12-01T10:00:00.000Z', envoye_le: null, ...surcharge,
});
const liste = (...notifications) => ({ data: { notifications, total: notifications.length, page: 1, par_page: 20 } });
const monter = () => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Emails /></MemoryRouter>);

describe('Emails (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('liste les échecs par défaut', async () => {
    api.get.mockResolvedValue(liste(notif('n1')));
    monter();
    expect(await screen.findByText('Sujet n1')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/admin/notifications', { params: { statut: 'echec', page: 1 } });
  });

  it('« Renvoyer » appelle l\'API puis la ligne disparaît de la liste des échecs', async () => {
    api.get.mockResolvedValueOnce(liste(notif('n1'), notif('n2'))).mockResolvedValueOnce(liste(notif('n2')));
    api.post.mockResolvedValue({ data: { notification: notif('n1', { statut: 'en_attente' }) } });
    monter();
    await screen.findByText('Sujet n1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Renvoyer' })[0]);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/admin/notifications/n1/renvoyer', {}, { silencieux: true }));
    await waitFor(() => expect(screen.queryByText('Sujet n1')).not.toBeInTheDocument());
    expect(screen.getByText('Sujet n2')).toBeInTheDocument();
  });

  it('une ligne sensible n\'a pas de bouton « Renvoyer »', async () => {
    api.get.mockResolvedValue(liste(notif('n1', { sensible: true })));
    monter();
    await screen.findByText('Sujet n1');
    expect(screen.queryByRole('button', { name: 'Renvoyer' })).not.toBeInTheDocument();
  });

  it('un 409 NOTIFICATION_NON_RENVOYABLE affiche le message de l\'API', async () => {
    api.get.mockResolvedValue(liste(notif('n1')));
    api.post.mockRejectedValue(erreurApi(409, { code: 'NOTIFICATION_NON_RENVOYABLE', message: 'Seule une notification en échec dont le contenu est conservé peut être renvoyée.' }));
    monter();
    await screen.findByText('Sujet n1');
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer' }));
    expect(await screen.findByText(/dont le contenu est conservé/)).toBeInTheDocument();
  });

  it('changer le filtre interroge l\'API avec le nouveau statut', async () => {
    api.get.mockResolvedValue(liste(notif('n1')));
    monter();
    await screen.findByText('Sujet n1');
    fireEvent.change(screen.getByLabelText('Filtrer par statut'), { target: { value: 'envoye' } });
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/admin/notifications', { params: { statut: 'envoye', page: 1 } }));
  });
});
