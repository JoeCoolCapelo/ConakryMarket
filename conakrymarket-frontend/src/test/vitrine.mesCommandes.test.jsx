import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { infosBoutique, monter, repondre, suiviFixture } from './vitrineHelpers';
import { extraireJeton, lireMesCommandes, retenirCommande } from '../utils/mesCommandes';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const J1 = 'AbCdEfGhIjKlMnOpQrStUvWx12345678';
const J2 = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa_-9876';

describe('mesCommandes (stockage local)', () => {
  beforeEach(() => localStorage.clear());

  it('retient les commandes par boutique, la plus récente en premier, sans doublon', () => {
    retenirCommande('b', { jeton: J1, reference: 'CMD-0001', montant_total: 1000, cree_le: '2026-12-01T10:00:00.000Z' });
    retenirCommande('b', { jeton: J2, reference: 'CMD-0002', montant_total: 2000, cree_le: '2026-12-02T10:00:00.000Z' });
    retenirCommande('b', { jeton: J1, reference: 'CMD-0001', montant_total: 1000, cree_le: '2026-12-01T10:00:00.000Z' });
    expect(lireMesCommandes('b').map((c) => c.reference)).toEqual(['CMD-0001', 'CMD-0002']);
    expect(lireMesCommandes('autre')).toEqual([]);
  });

  it('ignore un jeton invalide et un stockage corrompu', () => {
    retenirCommande('b', { jeton: 'court' });
    expect(lireMesCommandes('b')).toEqual([]);
    localStorage.setItem('commandes:b', '{pas du json');
    expect(lireMesCommandes('b')).toEqual([]);
  });

  it('extrait le jeton d\'un lien complet, d\'un chemin ou du jeton seul', () => {
    expect(extraireJeton(`https://exemple.com/b/b/suivi/${J1}`)).toBe(J1);
    expect(extraireJeton(` /b/b/suivi/${J1} `)).toBe(J1);
    expect(extraireJeton(J1)).toBe(J1);
    expect(extraireJeton('bonjour')).toBeNull();
    expect(extraireJeton('')).toBeNull();
  });
});

describe('page Mes commandes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('sans commande : message et lien vers les produits', async () => {
    repondre({ '/vitrine/b': infosBoutique() });
    monter('/b/b/commandes');
    expect(await screen.findByText('Aucune commande sur ce téléphone')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les produits' })).toHaveAttribute('href', '/b/b/produits');
  });

  it('liste les commandes retenues avec leur statut à jour et un lien vers le suivi', async () => {
    retenirCommande('b', { jeton: J1, reference: 'CMD-0042', montant_total: 30000, cree_le: '2026-12-01T10:00:00.000Z' });
    repondre({ '/vitrine/b': infosBoutique(), [`/vitrine/b/suivi/${J1}`]: suiviFixture() });
    monter('/b/b/commandes');
    const lien = await screen.findByRole('link', { name: /CMD-0042/ });
    expect(lien).toHaveAttribute('href', `/b/b/suivi/${J1}`);
    expect(within(lien).getByText(/30 000 GNF/)).toBeInTheDocument();
    expect(await within(lien).findByText('Livrée')).toBeInTheDocument();
  });

  it('un lien de suivi collé ouvre la commande ; un texte invalide affiche une aide', async () => {
    repondre({ '/vitrine/b': infosBoutique(), [`/vitrine/b/suivi/${J2}`]: suiviFixture() });
    monter('/b/b/commandes');
    const champ = await screen.findByLabelText('Retrouver une commande');
    fireEvent.change(champ, { target: { value: 'bonjour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suivre' }));
    expect(screen.getByText(/Collez le lien de suivi/)).toBeInTheDocument();
    fireEvent.change(champ, { target: { value: `https://exemple.com/b/b/suivi/${J2}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Suivre' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'CMD-0042' })).toBeInTheDocument();
  });

  it('ouvrir une page de suivi retient la commande', async () => {
    repondre({ '/vitrine/b': infosBoutique(), [`/vitrine/b/suivi/${J1}`]: suiviFixture() });
    monter(`/b/b/suivi/${J1}`);
    await screen.findByRole('heading', { level: 1, name: 'CMD-0042' });
    expect(lireMesCommandes('b')).toEqual([
      { jeton: J1, reference: 'CMD-0042', montant_total: 30000, cree_le: '2026-12-01T10:00:00.000Z' },
    ]);
  });

  it('la barre d\'onglets propose « Commandes »', async () => {
    repondre({ '/vitrine/b': infosBoutique() });
    monter('/b/b/commandes');
    const nav = await screen.findByRole('navigation', { name: 'Navigation de la boutique' });
    expect(within(nav).getByRole('link', { name: 'Commandes' })).toHaveAttribute('aria-current', 'page');
  });
});
