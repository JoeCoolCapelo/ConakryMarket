import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BandeauPromo, { tempsRestant } from '../components/vitrine/BandeauPromo';

const MAINTENANT = new Date('2026-12-20T10:00:00Z');
const dans = (ms) => new Date(MAINTENANT.getTime() + ms).toISOString();
const MIN = 60_000;
const H = 60 * MIN;
const J = 24 * H;

const promo = (extra = {}) => ({
  titre: 'Soldes de fin d\'année', pourcentage: 20, portee: 'boutique', categorie: null, fin: dans(3 * J), ...extra,
});
const monter = (promotion, props = {}) => render(
  <MemoryRouter><BandeauPromo promotion={promotion} slug="awa" {...props} /></MemoryRouter>,
);

describe('tempsRestant', () => {
  it('affiche jours et heures', () => {
    expect(tempsRestant(new Date(MAINTENANT.getTime() + 3 * J + 4 * H), MAINTENANT)).toBe('Plus que 3 j 4 h');
  });
  it('affiche heures et minutes', () => {
    expect(tempsRestant(new Date(MAINTENANT.getTime() + 5 * H + 12 * MIN), MAINTENANT)).toBe('Plus que 5 h 12 min');
  });
  it('affiche les minutes seules', () => {
    expect(tempsRestant(new Date(MAINTENANT.getTime() + 40 * MIN), MAINTENANT)).toBe('Plus que 40 min');
  });
  it('ne descend jamais sous 1 min tant que la promo court', () => {
    expect(tempsRestant(new Date(MAINTENANT.getTime() + 20_000), MAINTENANT)).toBe('Plus que 1 min');
  });
});

describe('BandeauPromo', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(MAINTENANT); });
  afterEach(() => vi.useRealTimers());

  it('affiche titre, pourcentage, portée boutique et lien promo', () => {
    monter(promo());
    expect(screen.getByText('Soldes de fin d\'année')).toBeTruthy();
    expect(screen.getByText('-20 %')).toBeTruthy();
    expect(screen.getByText('sur toute la boutique')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voir les produits en promo' }).getAttribute('href')).toBe('/b/awa/produits?promo=1');
  });

  it('portée catégorie : nomme la catégorie et renvoie vers ses produits', () => {
    monter(promo({ portee: 'categorie', categorie: { nom: 'Femmes', slug: 'femmes' } }));
    expect(screen.getByText('sur la catégorie Femmes')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voir les produits en promo' }).getAttribute('href')).toBe('/b/awa/produits?categorie=femmes');
  });

  it('portée produits : sélection de produits', () => {
    monter(promo({ portee: 'produits' }));
    expect(screen.getByText('sur une sélection de produits')).toBeTruthy();
  });

  it('met le compte à rebours à jour chaque minute', () => {
    monter(promo({ fin: dans(40 * MIN) }));
    expect(screen.getByText('Plus que 40 min')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByText('Plus que 39 min')).toBeTruthy();
  });

  it('disparaît quand la promo se termine', () => {
    monter(promo({ fin: dans(90_000) }));
    expect(screen.getByText('Soldes de fin d\'année')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(2 * 60_000); });
    expect(screen.queryByText('Soldes de fin d\'année')).toBeNull();
  });

  it('ne montre rien sans promotion ou si elle est déjà finie', () => {
    const { container } = monter(null);
    expect(container.firstChild).toBeNull();
    const { container: c2 } = monter(promo({ fin: dans(-1000) }));
    expect(c2.firstChild).toBeNull();
  });

  it('nettoie son minuteur au démontage', () => {
    const { unmount } = monter(promo());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('en aperçu, le lien est désactivé', () => {
    monter(promo(), { apercu: true });
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Voir les produits en promo')).toBeTruthy();
  });
});
