import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, monter, erreurApi } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const carte = (n) => ({ id: `id-${n}`, nom: `Robe ${n}`, slug: `robe-${n}`, prix: 15000, prix_barre: null, image: null, note_moyenne: 4, en_stock: true });

describe('catalogue et fiche produit', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lit les filtres dans l\'URL, les envoie à l\'API et pagine', async () => {
    api.get.mockImplementation(async (url, config) => {
      if (url === '/vitrine/b') return { data: infosBoutique() };
      if (url === '/vitrine/b/categories') return { data: { categories: [{ id: 'c1', nom: 'Robes', slug: 'robes', nb_produits: 30 }] } };
      if (url === '/vitrine/b/produits') return { data: { produits: [carte(config.params.page)], total: 30, page: config.params.page, par_page: 24 } };
      throw new Error(`URL inattendue ${url}`);
    });
    monter('/b/b/produits?categorie=robes&q=rob&prix_min=5000');
    await screen.findByText('Robe 1');
    expect(api.get).toHaveBeenCalledWith('/vitrine/b/produits', { params: { categorie: 'robes', q: 'rob', prix_min: '5000', page: 1 } });
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await screen.findByText('Robe 2');
    expect(api.get).toHaveBeenLastCalledWith('/vitrine/b/produits', { params: { categorie: 'robes', q: 'rob', prix_min: '5000', page: 2 } });
  });

  it('fiche produit : la quantité est limitée au stock et l\'ajout alimente le panier de la boutique', async () => {
    const produit = { id: 'p1', nom: 'Robe', slug: 'robe', prix: 15000, prix_barre: null, images: [], description: 'Jolie', caracteristiques: [{ nom: 'Taille', valeur: 'M' }], stock: 2, en_stock: true, note_moyenne: 0, nb_avis: 0, categorie: null };
    api.get.mockImplementation(async (url) => {
      if (url === '/vitrine/b') return { data: infosBoutique() };
      if (url === '/vitrine/b/produits/robe') return { data: { produit } };
      if (url === '/vitrine/b/produits/robe/avis') return { data: { avis: [], total: 0, page: 1, par_page: 10 } };
      throw new Error(`URL inattendue ${url}`);
    });
    monter('/b/b/produits/robe');
    await screen.findByText('Robe', { selector: 'h1' });
    expect(screen.getByText('Taille')).toBeInTheDocument();
    const plus = screen.getByRole('button', { name: 'Augmenter la quantité' });
    fireEvent.click(plus);
    expect(plus).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au panier' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('panier:b'))[0]).toMatchObject({ produit_id: 'p1', quantite: 2, stock: 2 }));
    expect(localStorage.getItem('panier:a')).toBeNull();
  });

  it('fiche produit : « introuvable » seulement sur 404, message d indisponibilité sinon', async () => {
    const repondreProduit = (err) => api.get.mockImplementation(async (url) => {
      if (url === '/vitrine/b') return { data: infosBoutique() };
      if (url === '/vitrine/b/produits/robe') throw err;
      if (url === '/vitrine/b/produits/robe/avis') return { data: { avis: [], total: 0, page: 1, par_page: 10 } };
      throw new Error(`URL inattendue ${url}`);
    });
    repondreProduit(erreurApi(500, {}));
    monter('/b/b/produits/robe');
    expect(await screen.findByText(/momentanément indisponible/)).toBeInTheDocument();
    expect(screen.queryByText('Produit introuvable')).not.toBeInTheDocument();
    cleanup();
    repondreProduit(erreurApi(404, { code: 'PRODUIT_INTROUVABLE' }));
    monter('/b/b/produits/robe');
    expect(await screen.findByText('Produit introuvable')).toBeInTheDocument();
  });

  it('filtre de prix : une seule requête après la pause de saisie', async () => {
    api.get.mockImplementation(async (url, config) => {
      if (url === '/vitrine/b') return { data: infosBoutique() };
      if (url === '/vitrine/b/categories') return { data: { categories: [] } };
      if (url === '/vitrine/b/produits') return { data: { produits: [carte(1)], total: 1, page: 1, par_page: 24 } };
      throw new Error(`URL inattendue ${url}`);
    });
    monter('/b/b/produits');
    await screen.findByText('Robe 1');
    const avant = api.get.mock.calls.filter((c) => c[0] === '/vitrine/b/produits').length;
    const min = screen.getAllByPlaceholderText('0')[0];
    for (const v of ['1', '15', '150']) fireEvent.change(min, { target: { value: v } });
    expect(api.get.mock.calls.filter((c) => c[0] === '/vitrine/b/produits')).toHaveLength(avant);
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/vitrine/b/produits', { params: { prix_min: '150', page: 1 } }));
    expect(api.get.mock.calls.filter((c) => c[0] === '/vitrine/b/produits')).toHaveLength(avant + 1);
  });
});
