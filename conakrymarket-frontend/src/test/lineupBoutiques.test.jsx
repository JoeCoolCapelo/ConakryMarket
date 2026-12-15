import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LineupBoutiques from '../components/accueil/LineupBoutiques';

class Observateur {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const simulerMouvementReduit = (reduit) => vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
  matches: reduit, addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));

const FANTA = { nom: 'Mode Fanta', slug: 'mode-fanta', logo_url: null, banniere_url: 'https://images.unsplash.com/photo-1?w=1600', couleur_principale: '#D9480F', description: 'Boubous et wax.', ville: 'Conakry' };
const NUE = { nom: 'Tech Kaloum', slug: 'tech-kaloum', logo_url: null, banniere_url: null, couleur_principale: null, description: null, ville: null };

const monter = (boutique) => render(<MemoryRouter><LineupBoutiques boutique={boutique} /></MemoryRouter>);

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', Observateur);
  vi.stubGlobal('ResizeObserver', Observateur);
  simulerMouvementReduit(false);
});

afterEach(() => vi.unstubAllGlobals());

describe('LineupBoutiques', () => {
  it('une seule carte : la boutique visitée, menant à sa boutique', () => {
    monter(FANTA);
    const liens = screen.getAllByRole('link');
    expect(liens).toHaveLength(1);
    expect(liens[0]).toHaveAttribute('href', '/b/mode-fanta');
    expect(within(liens[0]).getByText('Conakry')).toBeInTheDocument();
    expect(within(liens[0]).getByText('Boubous et wax.')).toBeInTheDocument();
    expect(screen.getByText('La boutique que vous visitiez vous attend.')).toBeInTheDocument();
  });

  it('sans bannière ni description : la carte reste complète', () => {
    monter(NUE);
    const lien = screen.getByRole('link');
    expect(within(lien).getByRole('heading', { name: 'Tech Kaloum' })).toBeInTheDocument();
    expect(lien.querySelector('img')).toBeNull();
  });

  it('les images sont décoratives (le nom de la boutique est dans le lien)', () => {
    monter(FANTA);
    for (const img of screen.getByRole('link').querySelectorAll('img')) expect(img).toHaveAttribute('alt', '');
  });

  it('mouvement réduit : le titre ne glisse pas', () => {
    simulerMouvementReduit(true);
    monter(FANTA);
    expect(screen.getByRole('heading', { name: 'La vitrine', level: 2 }).style.transform).toBe('');
  });
});
