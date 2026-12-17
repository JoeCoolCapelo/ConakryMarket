import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import api from '../services/api';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { connecte, deconnecte } from '../store/authSlice';
import MonEspace from '../pages/MonEspace';
import BoutonInstaller from '../components/BoutonInstaller';
import {
  extraireSlugBoutique, lireBoutiqueVendeur, lireBoutiquesVisitees, retenirBoutiqueVendeur, retenirBoutiqueVisitee,
} from '../utils/boutiquesVisitees';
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

  it('téléphone client sans boutique : explique comment en ajouter, aucun tableau de bord', () => {
    monterEspace();
    expect(screen.getByRole('heading', { level: 1, name: 'Boutiques visitées' })).toBeInTheDocument();
    expect(screen.getByText("Aucune boutique pour l'instant")).toBeInTheDocument();
    expect(screen.queryByText(/tableau de bord/i)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Créer ma boutique' })).toBeNull();
    // Seul un lien discret permet à un vendeur sur un nouveau téléphone de s'identifier.
    expect(screen.getByRole('link', { name: 'Vous êtes vendeur ?' })).toHaveAttribute('href', '/connexion');
  });

  it('téléphone client : liste les boutiques visitées avec un lien vers chacune, et permet d’en retirer une', () => {
    retenirBoutiqueVisitee({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    retenirBoutiqueVisitee({ slug: 'tech-kaloum', nom: 'Tech Kaloum' });
    monterEspace();
    expect(screen.getByRole('link', { name: /Tech Kaloum/ })).toHaveAttribute('href', '/b/tech-kaloum');
    expect(screen.getByRole('link', { name: /Mode Fanta/ })).toHaveAttribute('href', '/b/mode-fanta');
    fireEvent.click(screen.getByRole('button', { name: 'Retirer Mode Fanta de la liste' }));
    expect(screen.queryByRole('link', { name: /Mode Fanta/ })).toBeNull();
    expect(lireBoutiquesVisitees().map((b) => b.slug)).toEqual(['tech-kaloum']);
  });

  it('téléphone vendeur déconnecté : seulement sa boutique et « Se connecter », pas les boutiques visitées', () => {
    retenirBoutiqueVisitee({ slug: 'tech-kaloum', nom: 'Tech Kaloum' });
    retenirBoutiqueVendeur({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    monterEspace();
    expect(screen.getByRole('heading', { level: 1, name: 'Ma boutique' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mode Fanta/ })).toHaveAttribute('href', '/b/mode-fanta');
    expect(screen.queryByText('Tech Kaloum')).toBeNull();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion');
  });

  it('téléphone vendeur connecté : ouvre son tableau de bord', () => {
    retenirBoutiqueVendeur({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    monterEspace({ token: 't', utilisateur: { role: 'marchand' }, boutique: null });
    expect(screen.getByRole('link', { name: 'Ouvrir mon tableau de bord' })).toHaveAttribute('href', '/dashboard');
  });

  it('la connexion d’un vendeur retient sa boutique sur le téléphone, même après déconnexion', () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(connecte({ token: 't', utilisateur: { role: 'marchand' }, boutique: { slug: 'mode-fanta', nom: 'Mode Fanta', logo_url: null } }));
    store.dispatch(deconnecte());
    expect(lireBoutiqueVendeur()).toMatchObject({ slug: 'mode-fanta', nom: 'Mode Fanta' });
  });

  it('la connexion d’un admin ne marque pas le téléphone comme celui d’un vendeur', () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(connecte({ token: 't', utilisateur: { role: 'admin' }, boutique: { slug: 'x', nom: 'X' } }));
    expect(lireBoutiqueVendeur()).toBeNull();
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

describe('Retrouver une boutique', () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

  const monterAvecRoutes = () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    return render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/app']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/app" element={<MonEspace />} />
            <Route path="/b/:slug" element={<Lieu />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
  };
  const Lieu = () => <p>Boutique ouverte : {useLocation().pathname}</p>;

  it('lit le lien complet, le chemin ou l’identifiant seul', () => {
    expect(extraireSlugBoutique('https://conakrymarket-mhku.onrender.com/b/capelo-s-shop')).toBe('capelo-s-shop');
    expect(extraireSlugBoutique('conakrymarket-mhku.onrender.com/b/Capelo-S-Shop/produits?x=1')).toBe('capelo-s-shop');
    expect(extraireSlugBoutique('  capelo-s-shop  ')).toBe('capelo-s-shop');
    expect(extraireSlugBoutique('Capelo shop')).toBeNull();
    expect(extraireSlugBoutique('')).toBeNull();
  });

  it('lien valide : vérifie la boutique puis l’ouvre', async () => {
    repondre({ '/vitrine/mode-fanta': infosBoutique() });
    monterAvecRoutes();
    fireEvent.change(screen.getByLabelText('Retrouver une boutique'), { target: { value: 'https://exemple.com/b/mode-fanta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
    expect(await screen.findByText('Boutique ouverte : /b/mode-fanta')).toBeInTheDocument();
  });

  it('texte qui n’est pas un lien : aide, sans appel au serveur', () => {
    monterAvecRoutes();
    fireEvent.change(screen.getByLabelText('Retrouver une boutique'), { target: { value: 'Mode Fanta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Collez le lien de la boutique');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('boutique inexistante : message clair, on reste sur la page', async () => {
    repondre({ '/vitrine/inconnue': Object.assign(new Error('404'), { response: { status: 404 } }) });
    monterAvecRoutes();
    fireEvent.change(screen.getByLabelText('Retrouver une boutique'), { target: { value: '/b/inconnue' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Aucune boutique ne correspond à ce lien');
    expect(screen.queryByText(/Boutique ouverte/)).toBeNull();
  });

  it('aussi proposé quand la liste contient déjà des boutiques', () => {
    retenirBoutiqueVisitee({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    monterEspace();
    expect(screen.getByLabelText('Retrouver une boutique')).toBeInTheDocument();
  });

  it('pas sur le téléphone d’un vendeur', () => {
    retenirBoutiqueVendeur({ slug: 'mode-fanta', nom: 'Mode Fanta' });
    monterEspace();
    expect(screen.queryByLabelText('Retrouver une boutique')).toBeNull();
  });
});
