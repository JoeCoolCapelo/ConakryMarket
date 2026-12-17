import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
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

const reponses = ({ vitrine, formules = FORMULES } = {}) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/public/formules') return { data: { formules } };
    if (url === '/public/chiffres') return { data: { boutiques: 42, produits: 1234, commandes: 567 } };
    if (url.startsWith('/vitrine/')) {
      if (!vitrine) throw Object.assign(new Error('introuvable'), { response: { status: 404 } });
      return { data: vitrine };
    }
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
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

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

  it('formule en promo : prix normal barré, prix réduit et badge avec la date de fin', async () => {
    reponses({ formules: [{ ...FORMULES[0], promo: { pourcentage: 20, libelle: 'Offre de lancement', fin: '2026-12-31T20:00:00.000Z' }, prix_mensuel_promo: 40000, prix_annuel_promo: 400000 }, FORMULES[1]] });
    monter();
    expect(await screen.findByText('40 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('50 000 GNF')).toHaveClass('line-through');
    expect(screen.getByText('400 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('500 000 GNF')).toHaveClass('line-through');
    expect(screen.getByText(/Offre de lancement · jusqu'au 31 déc\./)).toBeInTheDocument();
    expect(screen.getByText('150 000 GNF')).not.toHaveClass('line-through');
  });

  it('visiteur sans boutique visitée : aucune boutique affichée, aucune liste demandée', async () => {
    reponses();
    monter();
    await screen.findByText('Démarrage');
    expect(screen.queryByTestId('lineup')).not.toBeInTheDocument();
    expect(api.get.mock.calls.map(([url]) => url)).toEqual(expect.not.arrayContaining([expect.stringMatching(/boutiques/)]));
  });

  it('visiteur venu d\'une boutique : seule cette boutique est rappelée', async () => {
    localStorage.setItem('cm:derniere-boutique', 'chez-fanta');
    reponses({ vitrine: { disponible: true, boutique: { nom: 'Chez Fanta', slug: 'chez-fanta', logo_url: null, banniere_url: null, couleur_principale: '#ea580c', description: 'Mode', ville: 'Conakry' } } });
    monter();
    const vitrine = await screen.findByTestId('lineup');
    const liens = within(vitrine).getAllByRole('link');
    expect(liens).toHaveLength(1);
    expect(liens[0]).toHaveAttribute('href', '/b/chez-fanta');
    expect(api.get).toHaveBeenCalledWith('/vitrine/chez-fanta', { silencieux: true });
  });

  it('téléphone d\'un vendeur : sa boutique passe avant la dernière visitée', async () => {
    localStorage.setItem('cm:derniere-boutique', 'autre-boutique');
    localStorage.setItem('cm:boutique-vendeur', JSON.stringify({ slug: 'chez-fanta', nom: 'Chez Fanta', logo_url: null }));
    reponses({ vitrine: { disponible: true, boutique: { nom: 'Chez Fanta', slug: 'chez-fanta', logo_url: null, banniere_url: null, couleur_principale: '#ea580c', description: 'Mode', ville: 'Conakry' } } });
    monter();
    const vitrine = await screen.findByTestId('lineup');
    expect(within(vitrine).getAllByRole('link')[0]).toHaveAttribute('href', '/b/chez-fanta');
    expect(api.get).toHaveBeenCalledWith('/vitrine/chez-fanta', { silencieux: true });
    expect(api.get).not.toHaveBeenCalledWith('/vitrine/autre-boutique', expect.anything());
  });

  it('boutique visitée devenue indisponible ou supprimée : rien affiché, et elle est oubliée', async () => {
    localStorage.setItem('cm:derniere-boutique', 'disparue');
    reponses();
    monter();
    await screen.findByText('Démarrage');
    await waitFor(() => expect(localStorage.getItem('cm:derniere-boutique')).toBeNull());
    expect(screen.queryByTestId('lineup')).not.toBeInTheDocument();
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
