import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, monter, repondre, suiviFixture } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('suivi de commande', () => {

  it('le titre principal est en font-titre-vitrine', async () => {
    monter('/b/b/suivi/jeton');
    const titre = await screen.findByRole('heading', { level: 1, name: 'CMD-0042' });
    expect(titre.className).toContain('font-titre-vitrine');
  });
  beforeEach(() => {
    vi.clearAllMocks();
    repondre({ '/vitrine/b': infosBoutique(), '/vitrine/b/suivi/jeton': suiviFixture() });
  });

  it('affiche le statut en français, l\'historique et les articles', async () => {
    monter('/b/b/suivi/jeton');
    expect(await screen.findByText('CMD-0042')).toBeInTheDocument();
    expect(screen.getAllByText('Livrée').length).toBeGreaterThan(0);
    expect(screen.getByText('Nouvelle')).toBeInTheDocument();
    expect(screen.getByText(/Robe × 1/)).toBeInTheDocument();
    expect(screen.getByText(/Sac × 2/)).toBeInTheDocument();
  });

  it('article en promo : prix normal barré, prix payé et ligne de promo', async () => {
    const f = suiviFixture();
    f.commande.promotion = { titre: 'Soldes', pourcentage: 20 };
    f.commande.articles[0] = { ...f.commande.articles[0], prix_normal: 12500, prix_unitaire: 10000 };
    repondre({ '/vitrine/b': infosBoutique(), '/vitrine/b/suivi/jeton': f });
    monter('/b/b/suivi/jeton');
    expect((await screen.findByText('12 500 GNF')).className).toContain('line-through');
    expect(screen.getAllByText(/10 000 GNF/).length).toBeGreaterThan(0);
    expect(screen.getByText('Promo : Soldes (-20 %)')).toBeInTheDocument();
  });

  it('commande livrée : un formulaire d\'avis par article non noté, qui disparaît après l\'envoi', async () => {
    api.post.mockResolvedValue({ data: { avis: { produit_id: 'p2', note: 4 } } });
    monter('/b/b/suivi/jeton');
    await screen.findByText('CMD-0042');
    expect(screen.getAllByRole('form')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '4 étoiles' }));
    fireEvent.change(screen.getByLabelText(/Commentaire/), { target: { value: 'Très bien' } });
    fireEvent.click(screen.getByRole('button', { name: /Envoyer mon avis/ }));
    await waitFor(() => expect(screen.queryAllByRole('form')).toHaveLength(0));
    expect(screen.getByText(/Merci pour votre avis/)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      '/vitrine/b/suivi/jeton/avis',
      { produit_id: 'p2', note: 4, commentaire: 'Très bien' },
      expect.objectContaining({ silencieux: true })
    );
  });

  it('commande non livrée : aucun formulaire d\'avis', async () => {
    const f = suiviFixture();
    repondre({ '/vitrine/b': infosBoutique(), '/vitrine/b/suivi/jeton': { ...f, commande: { ...f.commande, statut: 'confirmee' }, avis_possibles: [] } });
    monter('/b/b/suivi/jeton');
    await screen.findByText('CMD-0042');
    expect(screen.queryAllByRole('form')).toHaveLength(0);
    expect(screen.getAllByText('Confirmée').length).toBeGreaterThan(0);
  });
});
