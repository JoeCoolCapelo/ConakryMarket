import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import api from '../services/api';
import Home from '../pages/Home';

// jsdom n'a pas IntersectionObserver (framer-motion whileInView, compteurs) : tout est considéré visible.
class ObservateurVisible {
  constructor(rappel) { this.rappel = rappel; }
  observe(cible) { this.rappel([{ target: cible, isIntersecting: true, intersectionRatio: 1 }]); }
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', ObservateurVisible);

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const FORMULES = [
  { id: 'f1', nom: 'Démarrage', prix_mensuel: 50000, prix_annuel: 500000, max_produits: 20, retirer_mention: false },
  { id: 'f2', nom: 'Pro', prix_mensuel: 150000, prix_annuel: 1500000, max_produits: null, retirer_mention: true },
];

const reponses = ({ boutiques = [], total = boutiques.length } = {}) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/public/formules') return { data: { formules: FORMULES } };
    if (url === '/public/chiffres') return { data: { boutiques: 42, produits: 1234, commandes: 567 } };
    if (url === '/public/boutiques-vitrines') return { data: { boutiques, total } };
    throw new Error(`URL inattendue ${url}`);
  });
};

const monter = () => {
  const store = configureStore({ reducer: { auth: authReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>
    </Provider>
  );
};

describe("page d'accueil", () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le hero avec le bouton vers /inscription', async () => {
    reponses();
    monter();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Créez votre boutique en ligne en 5 minutes');
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })[0]).toHaveAttribute('href', '/inscription');
    await screen.findByText('Pro');
  });

  it('ouvre sur la scène d\'emballage et ses deux chapitres', async () => {
    reponses();
    monter();
    const colis = screen.getByTestId('colis-anime');
    expect(within(colis).getByTestId('scene-emballage')).toBeInTheDocument();
    expect(within(colis).getByText(/pièce par pièce/, { selector: 'span' })).toBeInTheDocument();
    expect(within(colis).getByText(/emballés avec soin/, { selector: 'span' })).toBeInTheDocument();
    await screen.findByText('Pro');
  });

  it('rend les formules avec leurs prix formatés et « Produits illimités »', async () => {
    reponses();
    monter();
    expect(await screen.findByText('Démarrage')).toBeInTheDocument();
    expect(screen.getByText('50 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('150 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('500 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('1 500 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('Produits illimités')).toBeInTheDocument();
    expect(screen.getByText('Jusqu\'à 20 produits')).toBeInTheDocument();
  });

  it('vitrine vide : aucune boutique inventée, une invitation à créer la sienne', async () => {
    reponses({ boutiques: [] });
    monter();
    await screen.findByText('Démarrage');
    const vitrine = screen.getByTestId('lineup');
    expect(within(vitrine).getByRole('heading', { name: 'La vitrine', level: 2 })).toBeInTheDocument();
    expect(within(vitrine).queryByRole('link', { name: /Visiter la boutique/ })).not.toBeInTheDocument();
    expect(within(vitrine).getByRole('link', { name: /Créer ma boutique/ })).toHaveAttribute('href', '/inscription');
  });

  it('vitrine : chaque boutique mise en avant mène à sa boutique', async () => {
    reponses({ boutiques: [{ nom: 'Chez Fanta', slug: 'chez-fanta', logo_url: null, banniere_url: null, couleur_principale: '#ea580c', description: 'Mode', ville: 'Conakry' }] });
    monter();
    const vitrine = screen.getByTestId('lineup');
    const lien = await within(vitrine).findByRole('link', { name: /Chez Fanta/ });
    expect(lien).toHaveAttribute('href', '/b/chez-fanta');
    expect(within(lien).getByRole('heading', { name: 'Chez Fanta', level: 3 })).toBeInTheDocument();
    expect(within(vitrine).queryByRole('link', { name: /Créer ma boutique/ })).not.toBeInTheDocument();
    expect(within(vitrine).queryByRole('link', { name: /Voir toutes les boutiques/ })).not.toBeInTheDocument();
  });

  it('vitrine : plus de trois boutiques → bouton « Voir toutes les boutiques » vers la liste', async () => {
    const b = (n) => ({ nom: `Boutique ${n}`, slug: `b${n}`, logo_url: null, banniere_url: null, couleur_principale: '#ea580c', description: null, ville: 'Conakry' });
    reponses({ boutiques: [b(1), b(2), b(3)], total: 7 });
    monter();
    const vitrine = screen.getByTestId('lineup');
    const bouton = await within(vitrine).findByRole('link', { name: /Voir toutes les boutiques \(7\)/ });
    expect(bouton).toHaveAttribute('href', '/boutiques');
    expect(within(vitrine).getAllByRole('link', { name: /Visiter la boutique/ })).toHaveLength(3);
  });

  it('affiche les chiffres de la plateforme', async () => {
    reponses();
    monter();
    const section = (await screen.findByText('Boutiques en ligne')).closest('section');
    expect(await within(section).findByText('42', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await within(section).findByText('1 234', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await within(section).findByText('567', {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it('contient une FAQ d\'au moins cinq questions', async () => {
    reponses();
    monter();
    await screen.findByText('Démarrage');
    const faq = screen.getByRole('heading', { name: 'Questions fréquentes' }).closest('section');
    expect(within(faq).getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(5);
  });

  it('« Pour tous les commerces » : Mode, Électronique et Alimentation, sans Agricole', async () => {
    reponses();
    monter();
    const titre = await screen.findByRole('heading', { name: 'Pour tous les commerces' });
    const section = titre.closest('section');
    expect(within(section).getByText('Alimentation')).toBeInTheDocument();
    expect(within(section).queryByText(/agricole/i)).not.toBeInTheDocument();
  });
});
