import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import cartReducer from '../store/cartSlice';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { IMAGE_INDISPONIBLE } from '../utils/imageIndisponible';

const PRODUIT = { id: 'p1', slug: 'robe', nom: 'Robe wax', prix: 150000, en_stock: true, image: 'https://images.unsplash.com/robe.jpg' };

function afficher(produit = PRODUIT) {
  const store = configureStore({ reducer: { cart: cartReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/b/mode-fanta']}>
        <Routes><Route path="/b/:slug" element={<ProductCard product={produit} />} /></Routes>
      </MemoryRouter>
    </Provider>,
  );
  return screen.getByAltText('Robe wax');
}

describe('ProductCard : image indisponible', () => {
  it('remplace une image cassée par le placeholder local, une seule fois', () => {
    const img = afficher();
    const ecritures = [];
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(img, 'src', {
      get() { return src.get.call(img); },
      set(v) { ecritures.push(v); src.set.call(img, v); },
      configurable: true,
    });
    fireEvent.error(img);
    expect(img.src.endsWith(IMAGE_INDISPONIBLE)).toBe(true);
    // Si le placeholder échoue aussi, aucune nouvelle affectation (pas de boucle d'erreurs).
    fireEvent.error(img);
    fireEvent.error(img);
    expect(ecritures).toEqual([IMAGE_INDISPONIBLE]);
  });
});

describe('ProductCard : style éditorial', () => {
  it('le nom du produit est en font-titre-vitrine', () => {
    afficher();
    expect(screen.getByText('Robe wax').className).toContain('font-titre-vitrine');
  });

  it('note moyenne discrète seulement si elle est positive', () => {
    afficher({ ...PRODUIT, note_moyenne: 4.5, nb_avis: 3 });
    expect(screen.getByText('★ 4.5 (3)')).toBeInTheDocument();
  });

  it('aucune note quand elle vaut 0', () => {
    afficher({ ...PRODUIT, note_moyenne: 0, nb_avis: 0 });
    expect(screen.queryByText(/★/)).not.toBeInTheDocument();
  });

  it("le bouton « Ajouter <nom> au panier » ajoute le produit au panier", () => {
    afficher();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter Robe wax au panier' }));
    const panier = JSON.parse(localStorage.getItem('panier:mode-fanta'));
    expect(panier).toHaveLength(1);
    expect(panier[0]).toMatchObject({ produit_id: 'p1', nom: 'Robe wax', quantite: 1 });
  });

  it("en rupture : pastille et pas de bouton d'ajout", () => {
    afficher({ ...PRODUIT, en_stock: false });
    expect(screen.getByText('Rupture de stock')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
