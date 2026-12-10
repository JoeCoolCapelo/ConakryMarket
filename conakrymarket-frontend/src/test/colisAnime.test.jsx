import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ColisAnime, { LEGENDES_COLIS } from '../components/accueil/ColisAnime';

// jsdom n'a pas IntersectionObserver ni ResizeObserver (framer-motion, useScroll).
class Observateur {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const simulerMouvementReduit = (reduit) => vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
  matches: reduit, addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));

const monter = () => render(<MemoryRouter><ColisAnime /></MemoryRouter>);

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', Observateur);
  vi.stubGlobal('ResizeObserver', Observateur);
});

afterEach(() => vi.unstubAllGlobals());

describe('ColisAnime', () => {
  it('affiche le titre, la phrase et les deux boutons dès l\'arrivée', () => {
    simulerMouvementReduit(false); monter();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Créez votre boutique en ligne en 5 minutes');
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })[0]).toHaveAttribute('href', '/inscription');
    expect(screen.getByRole('link', { name: /Comment ça marche/ })).toHaveAttribute('href', '#comment-ca-marche');
  });

  it('mode animé : scène collée et une seule copie de chaque légende', () => {
    simulerMouvementReduit(false); monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
    for (const l of LEGENDES_COLIS) expect(screen.getAllByText(l)).toHaveLength(1);
    expect(screen.getByText('ConakryMarket')).toBeInTheDocument();
    expect(screen.getByText('Livré à Conakry')).toBeInTheDocument();
  });

  it('mouvement réduit : pas de scène collée, légendes en liste', () => {
    simulerMouvementReduit(true); monter();
    expect(screen.queryByTestId('scene-colis')).toBeNull();
    const items = within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(LEGENDES_COLIS);
    expect(screen.getByText('ConakryMarket')).toBeInTheDocument();
  });

  it('sans matchMedia : mode animé sans erreur', () => {
    vi.stubGlobal('matchMedia', undefined); monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
  });

  it('les illustrations sont masquées aux lecteurs d\'écran', () => {
    simulerMouvementReduit(false); monter();
    const svgs = document.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('le changement de préférence système bascule le mode', () => {
    let rappel;
    const requete = {
      matches: false,
      addEventListener: vi.fn((_, h) => { rappel = h; }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(requete));
    monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
    act(() => { requete.matches = true; rappel({ matches: true }); });
    expect(screen.queryByTestId('scene-colis')).toBeNull();
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  it('à l\'arrivée, le bouton final est caché (hors tabulation) et le bouton du hero visible', () => {
    simulerMouvementReduit(false); monter();
    const [hero, final] = [...document.querySelectorAll('a[href="/inscription"]')];
    expect(final.parentElement.style.visibility).toBe('hidden');
    expect(hero.closest('[style*="visibility: hidden"]')).toBeNull();
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })).toHaveLength(1);
  });
});
