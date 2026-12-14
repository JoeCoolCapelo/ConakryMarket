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

const BOUTIQUES = [
  { nom: 'Mode Fanta', slug: 'mode-fanta', logo_url: null, banniere_url: 'https://images.unsplash.com/photo-1?w=1600', couleur_principale: '#D9480F', description: 'Boubous et wax.', ville: 'Conakry' },
  { nom: 'Tech Kaloum', slug: 'tech-kaloum', logo_url: null, banniere_url: null, couleur_principale: null, description: null, ville: null },
];

const monter = (boutiques) => render(<MemoryRouter><LineupBoutiques boutiques={boutiques} /></MemoryRouter>);

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', Observateur);
  vi.stubGlobal('ResizeObserver', Observateur);
  simulerMouvementReduit(false);
});

afterEach(() => vi.unstubAllGlobals());

describe('LineupBoutiques', () => {
  it('une carte par boutique, dans l\'ordre, chacune menant à sa boutique', () => {
    monter(BOUTIQUES);
    const cartes = screen.getAllByRole('listitem');
    expect(cartes).toHaveLength(2);
    expect(within(cartes[0]).getByRole('link')).toHaveAttribute('href', '/b/mode-fanta');
    expect(within(cartes[1]).getByRole('link')).toHaveAttribute('href', '/b/tech-kaloum');
    expect(within(cartes[0]).getByText('Conakry')).toBeInTheDocument();
    expect(within(cartes[0]).getByText('Boubous et wax.')).toBeInTheDocument();
  });

  it('sans bannière ni description : la carte reste complète', () => {
    monter([BOUTIQUES[1]]);
    const carte = screen.getByRole('listitem');
    expect(within(carte).getByRole('heading', { name: 'Tech Kaloum' })).toBeInTheDocument();
    expect(carte.querySelector('img')).toBeNull();
  });

  it('les images sont décoratives (le nom de la boutique est dans le lien)', () => {
    monter([BOUTIQUES[0]]);
    for (const img of screen.getByRole('listitem').querySelectorAll('img')) expect(img).toHaveAttribute('alt', '');
  });

  it('liste vide : une invitation, aucune boutique inventée', () => {
    monter([]);
    expect(screen.getByText('Votre boutique peut être la première ici.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Créer ma boutique/ })).toHaveAttribute('href', '/inscription');
    expect(screen.queryByText(/vendent déjà/)).toBeNull();
  });

  it('mouvement réduit : le titre ne glisse pas', () => {
    simulerMouvementReduit(true);
    monter(BOUTIQUES);
    expect(screen.getByRole('heading', { name: 'La vitrine', level: 2 }).style.transform).toBe('');
  });
});
