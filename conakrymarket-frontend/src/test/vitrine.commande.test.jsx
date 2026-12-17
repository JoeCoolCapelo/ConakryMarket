import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import { infosBoutique, article, monter, repondre, erreurApi } from './vitrineHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const paniers = () => ({ a: [article(UUID_A)], b: [article(UUID_B, { quantite: 2, stock: 5 })] });

const remplir = async () => {
  await screen.findByLabelText(/Nom complet/);
  fireEvent.change(screen.getByLabelText(/Nom complet/), { target: { value: 'Mariama Diallo' } });
  fireEvent.change(screen.getByLabelText(/Téléphone/), { target: { value: '622000000' } });
  fireEvent.change(screen.getByLabelText(/Ville/), { target: { value: 'Conakry' } });
  fireEvent.change(screen.getByLabelText(/Quartier/), { target: { value: 'Kaloum' } });
  fireEvent.change(screen.getByLabelText(/Où livrer/), { target: { value: 'Près du marché, portail bleu' } });
};
const valider = () => fireEvent.click(screen.getByRole('button', { name: /Confirmer la commande/ }));

const REPONSE = {
  commande: { numero: 42, reference: 'CMD-0042', jeton_suivi: 'J'.repeat(32), statut: 'nouvelle', montant_total: 20000, mode_paiement: 'orange_money' },
  instructions_paiement: { type: 'orange_money', numero: '622 11 22 33', montant_total: 20000, reference: 'CMD-0042' },
  lien_suivi: `/b/b/suivi/${'J'.repeat(32)}`,
};

describe('commande', () => {

  it('le titre principal est en font-titre-vitrine', async () => {
    monter('/b/b/commande', { paniers: paniers() });
    const titre = await screen.findByRole('heading', { level: 1, name: 'Finaliser ma commande' });
    expect(titre.className).toContain('font-titre-vitrine');
  });

  it('confirmation : le titre principal est en font-titre-vitrine', async () => {
    monter('/b/b/commande/confirmation', { state: { ...REPONSE, articles: [article(UUID_B, { quantite: 2 })] } });
    const titre = await screen.findByRole('heading', { level: 1, name: 'Commande enregistrée' });
    expect(titre.className).toContain('font-titre-vitrine');
  });
  beforeEach(() => {
    vi.clearAllMocks();
    repondre({ '/vitrine/b': infosBoutique() });
  });

  it('n\'envoie que les articles de la boutique, vide seulement son panier et affiche la confirmation', async () => {
    api.post.mockResolvedValue({ data: REPONSE });
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    await screen.findByText('CMD-0042');
    expect(api.post).toHaveBeenCalledTimes(1);
    const [url, corps, config] = api.post.mock.calls[0];
    expect(url).toBe('/vitrine/b/commandes');
    expect(corps.articles).toEqual([{ produit_id: UUID_B, quantite: 2 }]);
    expect(corps.total_attendu).toBe(20000);
    expect(corps.mode_paiement).toBe('orange_money');
    expect(corps.client).toMatchObject({ nom: 'Mariama Diallo', telephone: '+224622000000', ville: 'Conakry', quartier: 'Kaloum', details: 'Près du marché, portail bleu' });
    expect(corps.client).not.toHaveProperty('email');
    expect(config).toMatchObject({ silencieux: true });
    expect(localStorage.getItem('panier:b')).toBeNull();
    expect(JSON.parse(localStorage.getItem('panier:a'))).toHaveLength(1);
    // La commande est retenue pour l'onglet « Commandes » de ce téléphone.
    expect(JSON.parse(localStorage.getItem('commandes:b'))).toEqual([
      { jeton: 'J'.repeat(32), reference: 'CMD-0042', montant_total: 20000 },
    ]);
    // Confirmation : instructions avec le numéro Orange Money et le montant formaté
    expect(screen.getByText(/Envoyez 20 000 GNF par Orange Money au 622 11 22 33 en indiquant CMD-0042/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copier/ })).toBeInTheDocument();
  });

  it('quartier et lieu de livraison obligatoires : rien n\'est envoyé sans eux', async () => {
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    fireEvent.change(screen.getByLabelText(/Quartier/), { target: { value: ' ' } });
    fireEvent.change(screen.getByLabelText(/Où livrer/), { target: { value: 'ici' } });
    valider();
    expect(await screen.findByText('Indiquez votre quartier.')).toBeInTheDocument();
    expect(screen.getByText(/Décrivez où livrer/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('propose l\'email facultatif avec son explication', async () => {
    monter('/b/b/commande', { paniers: paniers() });
    expect(await screen.findByText(/pour recevoir le suivi par email/i)).toBeInTheDocument();
  });

  it('409 STOCK_INSUFFISANT : affiche l\'article, ajuste sa quantité et garde le reste du panier', async () => {
    api.post.mockRejectedValue(erreurApi(409, {
      code: 'STOCK_INSUFFISANT', message: 'Stock insuffisant pour un ou plusieurs produits.',
      details: [{ produit_id: UUID_B, nom: `Produit ${UUID_B}`, stock_disponible: 1 }],
    }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    expect(await screen.findByText(/seulement 1 disponible/i)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('panier:b'))).toEqual([expect.objectContaining({ produit_id: UUID_B, quantite: 1 })]);
    expect(JSON.parse(localStorage.getItem('panier:a'))).toHaveLength(1);
  });

  it('409 STOCK_INSUFFISANT avec stock 0 : retire la ligne mais ne vide rien d\'autre', async () => {
    api.post.mockRejectedValue(erreurApi(409, {
      code: 'STOCK_INSUFFISANT', message: 'x', details: [{ produit_id: UUID_B, nom: 'Sac', stock_disponible: 0 }],
    }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    expect(await screen.findByText(/n'est plus en stock/i)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('panier:a'))).toHaveLength(1);
  });

  it('400 VALIDATION : l\'erreur s\'affiche sous le téléphone', async () => {
    api.post.mockRejectedValue(erreurApi(400, {
      code: 'VALIDATION', message: 'Données invalides',
      erreurs: [{ champ: 'body.client.telephone', message: 'Numéro de téléphone guinéen invalide.' }],
    }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    const message = await screen.findByText('Numéro de téléphone guinéen invalide.');
    expect(screen.getByLabelText(/Téléphone/).closest('div').parentElement).toContainElement(message);
    expect(JSON.parse(localStorage.getItem('panier:b'))).toHaveLength(1);
  });

  it('MODE_PAIEMENT_INDISPONIBLE et PRODUIT_INDISPONIBLE : messages clairs', async () => {
    api.post.mockRejectedValueOnce(erreurApi(400, { code: 'MODE_PAIEMENT_INDISPONIBLE', message: 'x' }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    expect(await screen.findByText(/mode de paiement n'est plus proposé/i)).toBeInTheDocument();
    api.post.mockRejectedValueOnce(erreurApi(400, { code: 'PRODUIT_INDISPONIBLE', message: 'x', details: [{ produit_id: UUID_B }] }));
    valider();
    await waitFor(() => expect(screen.getByText(/ne sont plus disponibles/i)).toBeInTheDocument());
    expect(localStorage.getItem('panier:b')).toBeNull();
    expect(JSON.parse(localStorage.getItem('panier:a'))).toHaveLength(1);
  });

  it('MODE_PAIEMENT_INDISPONIBLE : le moyen retiré est remplacé par le premier moyen restant', async () => {
    let appels = 0;
    api.get.mockImplementation(async () => {
      appels += 1;
      return { data: appels === 1 ? infosBoutique() : infosBoutique({ moyens_paiement: [{ type: 'especes_livraison', numero: null }] }) };
    });
    api.post.mockRejectedValueOnce(erreurApi(400, { code: 'MODE_PAIEMENT_INDISPONIBLE', message: 'x' }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    expect(screen.getByRole('radio', { name: /Orange Money/ })).toBeChecked();
    valider();
    await screen.findByText(/mode de paiement n'est plus proposé/i);
    await waitFor(() => expect(screen.queryByRole('radio', { name: /Orange Money/ })).not.toBeInTheDocument());
    expect(screen.getByRole('radio')).toBeChecked();
    api.post.mockResolvedValueOnce({ data: REPONSE });
    valider();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].mode_paiement).toBe('especes_livraison');
  });

  it('409 PRIX_MODIFIE : message, prix du panier mis à jour, formulaire gardé, second envoi au nouveau total', async () => {
    api.post.mockRejectedValueOnce(erreurApi(409, {
      code: 'PRIX_MODIFIE', message: 'x',
      details: { total: 24000, articles: [{ produit_id: UUID_B, prix_effectif: 12000, reduction: null }] },
    }));
    monter('/b/b/commande', { paniers: paniers() });
    await remplir();
    valider();
    expect(await screen.findByText('Les prix de certains articles ont changé. Votre panier a été mis à jour : nouveau total 24 000 GNF. Vérifiez puis confirmez à nouveau.')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('panier:b'))).toEqual([expect.objectContaining({ produit_id: UUID_B, prix: 12000, quantite: 2 })]);
    expect(screen.getByLabelText(/Nom complet/)).toHaveValue('Mariama Diallo');
    expect(api.post).toHaveBeenCalledTimes(1);
    api.post.mockResolvedValueOnce({ data: REPONSE });
    valider();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].total_attendu).toBe(24000);
  });

  it('confirmation sans état : redirige vers l\'accueil de la boutique', async () => {
    monter('/b/b/commande/confirmation');
    expect(await screen.findByText('Page accueil')).toBeInTheDocument();
  });
});
