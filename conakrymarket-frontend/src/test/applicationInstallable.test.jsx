import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import MonEspace from '../pages/MonEspace';
import BoutonInstaller from '../components/BoutonInstaller';
import { lireBoutiquesVisitees, retenirBoutiqueVisitee } from '../utils/boutiquesVisitees';
import { infosBoutique, monter as monterVitrine, repondre } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const monterEspace = (auth = { token: null, utilisateur: null, boutique: null }) => {
  const store = configureStore({ reducer: { auth: authReducer }, preloadedState: { auth } });
  return render(
    <Provider store={store}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MonEspace />
      </MemoryRouter>
    </Provider>,
  );
};

describe('boutiques visitées', () => {
  beforeEach(() => localStorage.clear());

  it('la plus récente en premier, sans doublon, slug et nom valides seulement', () => {
    retenirBoutiqueVisitee({ slug: 'mode-fanta', nom: 'Mode Fanta', logo_url: null });
    retenirBoutiqueVisitee({ slug: 'tech-kaloum', nom: 'Tech Kaloum', logo_url: 'https://res.cloudinary.com/x/l.png' });
    retenirBoutiqueVisitee({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    retenirBoutiqueVisitee({ slug: 'Pas Valide', nom: 'X' });
    retenirBoutiqueVisitee({ slug: 'sans-nom' });
    expect(lireBoutiquesVisitees().map((b) => b.slug)).toEqual(['mode-fanta', 'tech-kaloum']);
  });

  it('stockage corrompu : liste vide', () => {
    localStorage.setItem('cm:boutiques-visitees', 'pas du json');
    expect(lireBoutiquesVisitees()).toEqual([]);
  });

  it('visiter une boutique disponible la retient pour « Mon espace »', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monterVitrine('/b/x');
    await screen.findByText('Page accueil');
    expect(lireBoutiquesVisitees()[0]).toMatchObject({ slug: 'x', nom: infosBoutique().boutique.nom });
  });
});

describe('page Mon espace', () => {
  beforeEach(() => localStorage.clear());

  it('sans boutique : explique comment en ajouter ; accès vendeur par connexion seulement', () => {
    monterEspace();
    expect(screen.getByRole('heading', { level: 1, name: 'Boutiques visitées' })).toBeInTheDocument();
    expect(screen.getByText("Aucune boutique pour l'instant")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion');
    expect(screen.queryByRole('link', { name: 'Créer ma boutique' })).toBeNull();
  });

  it('liste les boutiques visitées avec un lien vers chacune, et permet d’en retirer une', () => {
    retenirBoutiqueVisitee({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    retenirBoutiqueVisitee({ slug: 'tech-kaloum', nom: 'Tech Kaloum' });
    monterEspace();
    expect(screen.getByRole('link', { name: /Tech Kaloum/ })).toHaveAttribute('href', '/b/tech-kaloum');
    expect(screen.getByRole('link', { name: /Mode Fanta/ })).toHaveAttribute('href', '/b/mode-fanta');
    fireEvent.click(screen.getByRole('button', { name: 'Retirer Mode Fanta de la liste' }));
    expect(screen.queryByRole('link', { name: /Mode Fanta/ })).toBeNull();
    expect(lireBoutiquesVisitees().map((b) => b.slug)).toEqual(['tech-kaloum']);
  });

  it('vendeur connecté : ouvre son tableau de bord', () => {
    monterEspace({ token: 't', utilisateur: { role: 'marchand' }, boutique: null });
    expect(screen.getByRole('link', { name: 'Ouvrir mon tableau de bord' })).toHaveAttribute('href', '/dashboard');
  });
});

describe('bouton « Installer ConakryMarket »', () => {
  const agentAvant = navigator.userAgent;
  afterEach(() => {
    Object.defineProperty(navigator, 'userAgent', { value: agentAvant, configurable: true });
  });

  it('navigateur sans installation possible : rien ne s’affiche', () => {
    render(<BoutonInstaller />);
    expect(screen.queryByRole('button', { name: /Installer/ })).toBeNull();
  });

  it('Android : ouvre la fenêtre d’installation du navigateur', async () => {
    const { brancherInstallation } = await import('../utils/installation');
    brancherInstallation();
    render(<BoutonInstaller />);
    const invitation = new Event('beforeinstallprompt');
    invitation.prompt = vi.fn();
    invitation.userChoice = Promise.resolve({ outcome: 'accepted' });
    act(() => { window.dispatchEvent(invitation); });
    fireEvent.click(await screen.findByRole('button', { name: /Installer ConakryMarket/ }));
    expect(invitation.prompt).toHaveBeenCalledTimes(1);
  });

  it('iPhone : explique le geste Partager → Sur l’écran d’accueil', () => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', configurable: true });
    render(<BoutonInstaller />);
    fireEvent.click(screen.getByRole('button', { name: /Installer ConakryMarket/ }));
    expect(screen.getByRole('dialog', { name: 'Installer ConakryMarket' })).toBeInTheDocument();
    expect(screen.getByText("Choisissez « Sur l'écran d'accueil ».")).toBeInTheDocument();
  });
});
