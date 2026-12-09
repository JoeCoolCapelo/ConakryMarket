import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, monter, repondre, erreurApi, suiviFixture } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('VitrineLayout', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pose la couleur de la boutique dans --couleur-boutique', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(document.querySelector('[data-vitrine]').style.getPropertyValue('--couleur-boutique')).toBe('#123456');
  });

  it('cache « Propulsé par ConakryMarket » quand afficher_mention est faux', async () => {
    repondre({ '/vitrine/x': infosBoutique({ afficher_mention: false }) });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(screen.queryByText(/Propulsé par ConakryMarket/)).not.toBeInTheDocument();
  });

  it('affiche la mention quand afficher_mention est vrai', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    expect(await screen.findByText(/Propulsé par ConakryMarket/)).toBeInTheDocument();
  });

  it('boutique indisponible : page Indisponible sauf pour le suivi', async () => {
    repondre({ '/vitrine/x': infosBoutique({ disponible: false }) });
    monter('/b/x/produits');
    expect(await screen.findByText(/temporairement indisponible/i)).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/vitrine/x/produits', expect.anything());
  });

  it('boutique indisponible : le suivi reste accessible', async () => {
    repondre({
      '/vitrine/x': infosBoutique({ disponible: false }),
      '/vitrine/x/suivi/j': suiviFixture(),
    });
    monter('/b/x/suivi/j');
    expect(await screen.findByText('CMD-0042')).toBeInTheDocument();
    expect(screen.queryByText(/temporairement indisponible/i)).not.toBeInTheDocument();
  });

  it('404 : « Boutique introuvable »', async () => {
    repondre({ '/vitrine/x': erreurApi(404, { code: 'BOUTIQUE_INTROUVABLE', message: 'Boutique introuvable.' }) });
    monter('/b/x');
    expect(await screen.findByText('Boutique introuvable')).toBeInTheDocument();
  });
});
