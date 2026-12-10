import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, article, monter, repondre } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const lire = (slug) => JSON.parse(localStorage.getItem(`panier:${slug}`));

describe('panier par boutique', () => {

  it('le titre principal est en font-titre-vitrine', async () => {
    monter('/b/b/panier', { paniers: { b: [article('2')] } });
    await screen.findByText('Produit 2');
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('font-titre-vitrine');
  });
  beforeEach(() => {
    vi.clearAllMocks();
    repondre({ '/vitrine/a': infosBoutique(), '/vitrine/b': infosBoutique() });
  });

  it('affiche uniquement le panier de la boutique courante, avec son total', async () => {
    monter('/b/b/panier', { paniers: { a: [article('1')], b: [article('2', { quantite: 2 })] } });
    expect(await screen.findByText('Produit 2')).toBeInTheDocument();
    expect(screen.queryByText('Produit 1')).not.toBeInTheDocument();
    expect(screen.getAllByText('20 000 GNF').length).toBeGreaterThan(0);
  });

  it('modifie la quantité et retire une ligne sans toucher à l\'autre boutique', async () => {
    monter('/b/b/panier', { paniers: { a: [article('1')], b: [article('2', { stock: 5 })] } });
    await screen.findByText('Produit 2');
    fireEvent.click(screen.getByRole('button', { name: 'Augmenter la quantité' }));
    expect(lire('b')[0].quantite).toBe(2);
    fireEvent.click(screen.getByTitle('Retirer'));
    expect(localStorage.getItem('panier:b')).toBeNull();
    expect(lire('a')).toHaveLength(1);
  });

  it('panier vide : invite à voir les produits', async () => {
    monter('/b/b/panier');
    expect(await screen.findByText(/panier est vide/i)).toBeInTheDocument();
  });
});
