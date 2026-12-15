import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import Reglages from '../pages/admin/Reglages';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const reglages = (contact = {}) => ({
  reglages: {
    duree_essai_jours: 14, seuil_alerte_jours: 7, numero_orange_money_plateforme: '+224620000000', boutiques_vitrines: [],
    contact_adresse: '', contact_telephone: '', contact_email: '', ...contact,
  },
});

describe('Reglages (admin)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: reglages() });
  });

  it('enregistre l’essai, l’alerte et le numéro, sans réglage de boutiques mises en avant', async () => {
    api.patch.mockResolvedValue({ data: reglages() });
    render(<Reglages />);
    fireEvent.change(await screen.findByLabelText("Durée d'essai (jours)"), { target: { value: '21' } });
    expect(screen.queryByText('Boutiques vitrines')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith(
      '/admin/reglages',
      {
        duree_essai_jours: 21, seuil_alerte_jours: 7, numero_orange_money_plateforme: '+224620000000',
        contact_adresse: '', contact_telephone: '', contact_email: '',
      },
      { silencieux: true },
    ));
  });

  it('contact du site : envoyé sans espaces autour, puis remplacé par les valeurs normalisées du serveur', async () => {
    api.patch.mockResolvedValue({ data: reglages({ contact_adresse: 'Kaloum, Conakry', contact_telephone: '+224620112233', contact_email: 'contact@conakrymarket.com' }) });
    render(<Reglages />);
    fireEvent.change(await screen.findByLabelText('Adresse'), { target: { value: ' Kaloum, Conakry ' } });
    fireEvent.change(screen.getByLabelText('Téléphone'), { target: { value: '620 11 22 33' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'Contact@ConakryMarket.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/reglages', expect.objectContaining({
      contact_adresse: 'Kaloum, Conakry', contact_telephone: '620 11 22 33', contact_email: 'Contact@ConakryMarket.com',
    }), { silencieux: true }));
    await waitFor(() => expect(screen.getByLabelText('Téléphone')).toHaveValue('+224620112233'));
    expect(screen.getByLabelText('Email')).toHaveValue('contact@conakrymarket.com');
  });
});
