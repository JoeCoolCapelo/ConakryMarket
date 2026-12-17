import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, monter, repondre, erreurApi, suiviFixture, article } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('VitrineLayout', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pose la couleur de la boutique dans --couleur-boutique', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(document.querySelector('[data-vitrine]').style.getPropertyValue('--couleur-boutique')).toBe('#123456');
  });

  it('cache « Propulsé par ConakryMarket » quand afficher_mention est faux', async () => {
    repondre({ '/vitrine/x': infosBoutique({ afficher_mention: false }) });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(screen.queryByText(/Propulsé par ConakryMarket/)).not.toBeInTheDocument();
  });

  it('affiche la mention quand afficher_mention est vrai', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    expect(await screen.findByText(/Propulsé par ConakryMarket/)).toBeInTheDocument();
  });

  it('retient la boutique visitée pour l\'accueil public ; une boutique indisponible n\'est pas retenue', async () => {
    localStorage.clear();
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(localStorage.getItem('cm:derniere-boutique')).toBe('x');
    cleanup();
    repondre({ '/vitrine/y': infosBoutique({ disponible: false }) });
    monter('/b/y');
    await screen.findByText(/temporairement indisponible/i);
    expect(localStorage.getItem('cm:derniere-boutique')).toBe('x');
  });

  it('boutique indisponible : page Indisponible sauf pour le suivi', async () => {
    repondre({ '/vitrine/x': infosBoutique({ disponible: false }) });
    monter('/b/x/produits');
    expect(await screen.findByText(/temporairement indisponible/i)).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/vitrine/x/produits', expect.anything());
  });

  it('boutique indisponible : le suivi reste accessible', async () => {
    repondre({
      '/vitrine/x': infosBoutique({ disponible: false }),
      '/vitrine/x/suivi/j': suiviFixture(),
    });
    monter('/b/x/suivi/j');
    expect(await screen.findByText('CMD-0042')).toBeInTheDocument();
    expect(screen.queryByText(/temporairement indisponible/i)).not.toBeInTheDocument();
  });

  it('adresse inconnue dans la boutique : page introuvable qui ramène à la boutique, jamais à la plateforme', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x/nimporte-quoi');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour à la boutique' })).toHaveAttribute('href', '/b/x');
    expect(document.querySelectorAll('a[href="/"]')).toHaveLength(0);
  });

  it('404 : « Boutique introuvable »', async () => {
    repondre({ '/vitrine/x': erreurApi(404, { code: 'BOUTIQUE_INTROUVABLE', message: 'Boutique introuvable.' }) });
    monter('/b/x');
    expect(await screen.findByText('Boutique introuvable')).toBeInTheDocument();
  });

  it('pose --texte-sur-boutique sombre pour une couleur claire', async () => {
    const infos = infosBoutique();
    infos.boutique.couleur_principale = '#FFD43B';
    repondre({ '/vitrine/x': infos });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(document.querySelector('[data-vitrine]').style.getPropertyValue('--texte-sur-boutique')).toBe('#1C1917');
  });

  it('pose --couleur-boutique-texte assombrie pour le texte sur fond clair', async () => {
    const infos = infosBoutique();
    infos.boutique.couleur_principale = '#FFD43B';
    repondre({ '/vitrine/x': infos });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const v = document.querySelector('[data-vitrine]').style.getPropertyValue('--couleur-boutique-texte');
    expect(v).toMatch(/^#[0-9A-F]{6}$/);
    expect(v).not.toBe('#FFD43B');
  });

  it("l'onglet actif porte aria-current et le Panier annonce son compteur", async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x', { paniers: { x: [article('p1'), article('p2')] } });
    await screen.findByText('Page accueil');
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    expect(within(nav).getByRole('link', { name: /Accueil/ })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /Produits/ })).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Panier, 2 articles' })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Panier, 2 articles' })).toBeInTheDocument();
  });

  it('onglets mobiles : Accueil, Produits, Panier, Commandes et WhatsApp', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    const liens = within(nav).getAllByRole('link');
    expect(liens).toHaveLength(5);
    expect(within(nav).getByRole('link', { name: /Accueil/ })).toHaveAttribute('href', '/b/x');
    expect(within(nav).getByRole('link', { name: /Produits/ })).toHaveAttribute('href', '/b/x/produits');
    expect(within(nav).getByRole('link', { name: /Panier/ })).toHaveAttribute('href', '/b/x/panier');
    expect(within(nav).getByRole('link', { name: 'Commandes' })).toHaveAttribute('href', '/b/x/commandes');
    expect(within(nav).getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/224/);
  });

  it("onglets sans WhatsApp quand la boutique n'a pas de numéro", async () => {
    const infos = infosBoutique();
    infos.boutique.whatsapp = null;
    repondre({ '/vitrine/x': infos });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
  });

  it("le compteur du panier apparaît dans l'en-tête et dans l'onglet Panier", async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x', { paniers: { x: [article('p1'), article('p2')] } });
    await screen.findByText('Page accueil');
    expect(screen.getAllByText('2')).toHaveLength(2);
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    expect(within(nav).getByText('2')).toBeInTheDocument();
  });

  it("le nom de la boutique est le titre de l'en-tête", async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const titre = within(screen.getByRole('banner')).getByRole('link', { name: /Chez Awa/ });
    expect(titre).toHaveAttribute('href', '/b/x');
    expect(titre.className).toContain('font-titre-vitrine');
  });

  it("l'onglet actif est mis en avant (pastille et couleur de la boutique), les autres restent neutres", async () => {
    repondre({ '/vitrine/x': infosBoutique(), '/vitrine/x/produits': { produits: [], total: 0 } });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    const accueil = within(nav).getByRole('link', { name: /Accueil/ });
    expect(within(accueil).getByTestId('onglet-actif-pastille')).toBeInTheDocument();
    expect(accueil.className).toContain('text-boutique');
    const produits = within(nav).getByRole('link', { name: /Produits/ });
    expect(produits.querySelector('[data-testid="onglet-actif-pastille"]')).toBeNull();
    expect(produits.className).toContain('text-stone-500');
  });

  it('aucun onglet mis en avant quand aucun ne correspond à la page', async () => {
    repondre({ '/vitrine/x': infosBoutique(), '/vitrine/x/categories': { categories: [] }, '/vitrine/x/produits': { produits: [], total: 0 } });
    monter('/b/x/accueil');
    const nav = await screen.findByRole('navigation', { name: 'Navigation de la boutique' });
    expect(nav.querySelector('[data-testid="onglet-actif-pastille"]')).toBeNull();
  });

  it('pied de page : le téléphone de la boutique ouvre le clavier d\'appel', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Appeler le 622000000' })).toHaveAttribute('href', 'tel:+224622000000');
  });

  it('pied de page : réseaux sociaux (https seulement), email et horaires', async () => {
    const base = infosBoutique();
    repondre({ '/vitrine/b': infosBoutique({ boutique: {
      ...base.boutique, facebook_url: 'https://www.facebook.com/chezawa', instagram_url: 'javascript:alert(1)',
      tiktok_url: 'https://www.tiktok.com/@chezawa', email_contact: 'contact@chezawa.gn', horaires: '9h–19h',
    } }) });
    monter('/b/b/panier');
    const reseaux = await screen.findByRole('list', { name: 'Réseaux sociaux' });
    expect(within(reseaux).getByRole('link', { name: 'Chez Awa sur Facebook' })).toHaveAttribute('href', 'https://www.facebook.com/chezawa');
    expect(within(reseaux).getByRole('link', { name: 'Chez Awa sur TikTok' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(reseaux).queryByRole('link', { name: /Instagram/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'contact@chezawa.gn' })).toHaveAttribute('href', 'mailto:contact@chezawa.gn');
    expect(screen.getByText('9h–19h')).toBeInTheDocument();
  });

  it('pied de page sans réseau : pas de liste de réseaux', async () => {
    repondre({ '/vitrine/b': infosBoutique() });
    monter('/b/b/panier');
    await screen.findByText('Propulsé par ConakryMarket');
    expect(screen.queryByRole('list', { name: 'Réseaux sociaux' })).not.toBeInTheDocument();
  });

  it('plus d\'onglet Rechercher en bas : la loupe de l\'en-tête ouvre la recherche et cherche dans les produits', async () => {
    repondre({ '/vitrine/x': infosBoutique(), '/vitrine/x/produits': { produits: [], total: 0, page: 1, par_page: 12 }, '/vitrine/x/categories': { categories: [] } });
    monter('/b/x');
    await screen.findByText('Page accueil');
    const nav = screen.getByRole('navigation', { name: 'Navigation de la boutique' });
    expect(within(nav).queryByRole('button', { name: /Rechercher/ })).not.toBeInTheDocument();
    const loupes = within(screen.getByRole('banner')).getAllByRole('button', { name: 'Rechercher' });
    expect(loupes).toHaveLength(2); // texte dès md, loupe ronde sur téléphone
    fireEvent.click(loupes[1]);
    const dialogue = screen.getByRole('dialog', { name: 'Rechercher dans la boutique' });
    const champ = within(dialogue).getByRole('searchbox', { name: 'Rechercher un produit' });
    fireEvent.change(champ, { target: { value: '  robe wax ' } });
    fireEvent.submit(champ.closest('form'));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/vitrine/x/produits', expect.objectContaining({ params: expect.objectContaining({ q: 'robe wax' }) })));
  });

  it('panneau de recherche : Échap le ferme ; la loupe de l’en-tête l’ouvre aussi', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    fireEvent.click(within(screen.getByRole('banner')).getAllByRole('button', { name: 'Rechercher' })[0]);
    expect(screen.getByRole('dialog', { name: 'Rechercher dans la boutique' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('retour dans l\'application installée', () => {
  beforeEach(() => vi.clearAllMocks());

  it('appli installée : une flèche ramène à « Mon espace »', async () => {
    const avant = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q === '(display-mode: standalone)', media: q, addEventListener() {}, removeEventListener() {} });
    try {
      repondre({ '/vitrine/x': infosBoutique() });
      monter('/b/x');
      await screen.findByText('Page accueil');
      expect(screen.getByRole('link', { name: 'Retour à mes boutiques' })).toHaveAttribute('href', '/app');
    } finally {
      window.matchMedia = avant;
    }
  });

  it('dans le navigateur : pas de flèche (le navigateur a déjà son bouton retour)', async () => {
    repondre({ '/vitrine/x': infosBoutique() });
    monter('/b/x');
    await screen.findByText('Page accueil');
    expect(screen.queryByRole('link', { name: 'Retour à mes boutiques' })).toBeNull();
  });
});
