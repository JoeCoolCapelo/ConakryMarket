import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import Footer from '../components/Footer';

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }));

const monter = () => render(<MemoryRouter><Footer /></MemoryRouter>);

describe('pied de page de la plateforme', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le contact réglé par l’admin, téléphone et email cliquables', async () => {
    api.get.mockResolvedValue({ data: { adresse: 'Kaloum, Conakry', telephone: '+224620112233', email: 'contact@conakrymarket.com' } });
    monter();
    expect(await screen.findByText('Kaloum, Conakry')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+224 620 11 22 33' })).toHaveAttribute('href', 'tel:+224620112233');
    expect(screen.getByRole('link', { name: 'contact@conakrymarket.com' })).toHaveAttribute('href', 'mailto:contact@conakrymarket.com');
    expect(api.get).toHaveBeenCalledWith('/public/contact');    expect(screen.getByRole('link', { name: 'Conditions générales' })).toHaveAttribute('href', '/conditions-generales');
    expect(screen.getByRole('link', { name: 'Confidentialité' })).toHaveAttribute('href', '/confidentialite');
  });

  it('une ligne vide est masquée ; tout vide ou erreur : pas de bloc Contact', async () => {
    api.get.mockResolvedValueOnce({ data: { adresse: '', telephone: '', email: 'contact@conakrymarket.com' } });
    const { unmount } = monter();
    await screen.findByText('contact@conakrymarket.com');
    expect(screen.queryByText(/\+224/)).not.toBeInTheDocument();
    unmount();

    api.get.mockResolvedValueOnce({ data: { adresse: '', telephone: '', email: '' } });
    const second = monter();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('heading', { name: 'Contact' })).not.toBeInTheDocument();
    second.unmount();

    api.get.mockRejectedValueOnce(new Error('réseau'));
    monter();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole('heading', { name: 'Contact' })).not.toBeInTheDocument();
  });
});
