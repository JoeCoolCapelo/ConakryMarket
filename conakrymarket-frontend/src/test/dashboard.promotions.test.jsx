import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import Promotions from '../pages/dashboard/Promotions';
import CommandeDetail from '../pages/dashboard/CommandeDetail';
import { erreurApi, repondreGet } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const FUTUR = { v7_startTransition: true, v7_relativeSplatPath: true };
const SILENCIEUX = { silencieux: true };

const promo = (surcharge) => ({
  id: 'p1', titre: 'Fêtes', pourcentage: 20, portee: 'boutique', categorie: null, produit_ids: [],
  debut: '2026-12-10T08:00:00.000Z', fin: '2026-12-31T20:00:00.000Z', actif: true, etat: 'en_cours', ...surcharge,
});

const liste = () => ({
  promotions: [
    promo(),
    promo({ id: 'p2', titre: 'Rentrée', etat: 'programmee', debut: '2027-09-01T08:00:00.000Z', fin: '2027-09-15T08:00:00.000Z' }),
    promo({ id: 'p3', titre: 'Été', etat: 'terminee', actif: false }),
  ],
});

const categories = () => ({ categories: [{ id: 'c1', nom: 'Robes', ordre: 0, nb_produits: 2 }] });
const produits = () => ({ produits: [{ id: 'pr1', nom: 'Robe wax' }, { id: 'pr2', nom: 'Sac en cuir' }], total: 2, page: 1, par_page: 100 });

const monter = () => render(<MemoryRouter future={FUTUR}><Promotions /></MemoryRouter>);

describe('Promotions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    repondreGet(api, {
      '/marchand/promotions': liste(),
      '/marchand/categories': categories(),
      '/marchand/produits': produits(),
    });
  });

  it('classe les promos en trois groupes', async () => {
    monter();
    const enCours = (await screen.findByRole('heading', { name: 'En cours' })).closest('section');
    expect(within(enCours).getByText('Fêtes')).toBeInTheDocument();
    const programmees = screen.getByRole('heading', { name: 'Programmées' }).closest('section');
    expect(within(programmees).getByText('Rentrée')).toBeInTheDocument();
    const terminees = screen.getByRole('heading', { name: 'Terminées' }).closest('section');
    expect(within(terminees).getByText('Été')).toBeInTheDocument();
  });

  it('envoie une nouvelle promo sur toute la boutique', async () => {
    api.post.mockResolvedValue({ data: { promotion: promo() } });
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Soldes' } });
    fireEvent.change(screen.getByLabelText('Pourcentage'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2099-01-10T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la promo' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/marchand/promotions',
      { titre: 'Soldes', pourcentage: 25, portee: 'boutique', fin: new Date('2099-01-10T10:00').toISOString() },
      SILENCIEUX,
    ));
  });

  it('le curseur et le champ du pourcentage restent synchronisés', async () => {
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Curseur du pourcentage'), { target: { value: '40' } });
    expect(screen.getByLabelText('Pourcentage')).toHaveValue(40);
  });

  it('envoie la catégorie choisie et le début renseigné', async () => {
    api.post.mockResolvedValue({ data: { promotion: promo() } });
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Robes' } });
    fireEvent.change(screen.getByLabelText('Portée'), { target: { value: 'categorie' } });
    fireEvent.change(await screen.findByLabelText('Catégorie'), { target: { value: 'c1' } });
    fireEvent.change(screen.getByLabelText('Début (vide = maintenant)'), { target: { value: '2099-01-01T08:00' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2099-01-10T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la promo' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/marchand/promotions',
      {
        titre: 'Robes', pourcentage: 10, portee: 'categorie', categorie_id: 'c1',
        debut: new Date('2099-01-01T08:00').toISOString(), fin: new Date('2099-01-10T10:00').toISOString(),
      },
      SILENCIEUX,
    ));
  });

  it('envoie les produits cochés', async () => {
    api.post.mockResolvedValue({ data: { promotion: promo() } });
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Sélection' } });
    fireEvent.change(screen.getByLabelText('Portée'), { target: { value: 'produits' } });
    fireEvent.click(await screen.findByLabelText('Sac en cuir'));
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2099-01-10T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la promo' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/marchand/promotions',
      expect.objectContaining({ portee: 'produits', produit_ids: ['pr2'] }),
      SILENCIEUX,
    ));
  });

  it('l\'aperçu du bandeau suit le titre tapé', async () => {
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Grand déstockage' } });
    const apercu = screen.getByTestId('apercu-bandeau');
    expect(within(apercu).getByText('Grand déstockage')).toBeInTheDocument();
    expect(within(apercu).queryByRole('link')).toBeNull();
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Vente flash' } });
    expect(within(apercu).getByText('Vente flash')).toBeInTheDocument();
  });

  it('un chevauchement (409) affiche le message dédié', async () => {
    api.post.mockRejectedValue(erreurApi(409, { code: 'PROMO_CHEVAUCHEMENT', message: 'Une autre promo est déjà active sur cette période.' }));
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Soldes' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2099-01-10T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la promo' }));
    expect(await screen.findByText('Une autre promo est déjà prévue sur cette période. Arrêtez-la ou choisissez d\'autres dates.')).toBeInTheDocument();
  });

  it('affiche les erreurs de validation sous les champs', async () => {
    api.post.mockRejectedValue(erreurApi(400, { code: 'VALIDATION', erreurs: [{ champ: 'body.titre', message: 'Le titre doit faire au moins 2 caractères.' }] }));
    monter();
    await screen.findByText('Fêtes');
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2099-01-10T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la promo' }));
    expect(await screen.findByText('Le titre doit faire au moins 2 caractères.')).toBeInTheDocument();
  });

  it('« Arrêter la promo » demande confirmation puis appelle /arreter', async () => {
    api.post.mockResolvedValue({ data: { promotion: promo({ actif: false, etat: 'terminee' }) } });
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Arrêter la promo Fêtes' }));
    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/marchand/promotions/p1/arreter', undefined, SILENCIEUX));
  });

  it('sans confirmation, rien n\'est arrêté', async () => {
    window.confirm.mockReturnValue(false);
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Arrêter la promo Fêtes' }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('supprime une promo programmée après confirmation', async () => {
    api.delete.mockResolvedValue({ data: {} });
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer la promo Rentrée' }));
    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/marchand/promotions/p2', SILENCIEUX));
  });

  it('modifie une promo programmée', async () => {
    api.patch.mockResolvedValue({ data: { promotion: promo() } });
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier la promo Rentrée' }));
    expect(screen.getByLabelText('Titre de la promo')).toHaveValue('Rentrée');
    expect(screen.getByLabelText('Début')).toBeInTheDocument();
    expect(screen.queryByLabelText('Début (vide = maintenant)')).toBeNull();
    fireEvent.change(screen.getByLabelText('Titre de la promo'), { target: { value: 'Rentrée 2027' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith(
      '/marchand/promotions/p2', expect.objectContaining({ titre: 'Rentrée 2027', pourcentage: 20, portee: 'boutique' }), SILENCIEUX,
    ));
  });
});

describe('CommandeDetail avec promo', () => {
  it('barre le prix normal et affiche la ligne promo', async () => {
    api.get.mockResolvedValue({
      data: {
        commande: {
          id: 'c1', numero: 12, reference: 'CMD-0012', statut: 'nouvelle', montant_total: 120000, mode_paiement: 'orange_money',
          promotion: { titre: 'Fêtes', pourcentage: 20 },
          cree_le: '2026-12-01T10:00:00.000Z', modifie_le: '2026-12-01T10:00:00.000Z',
          client: { id: 'k1', nom: 'Aïssatou', telephone: '+224620000000', email: null, ville: 'Conakry', quartier: 'Kaloum', details: null },
          articles: [{ id: 'a1', produit_id: 'p1', nom: 'Robe wax', prix_unitaire: 60000, prix_normal: 75000, quantite: 2, sous_total: 120000 }],
          historique: [{ statut: 'nouvelle', date: '2026-12-01T10:00:00.000Z', par: 'systeme' }],
        },
      },
    });
    render(
      <MemoryRouter initialEntries={['/dashboard/commandes/c1']} future={FUTUR}>
        <Routes><Route path="/dashboard/commandes/:id" element={<CommandeDetail />} /></Routes>
      </MemoryRouter>
    );
    const barre = await screen.findByText('75 000 GNF');
    expect(barre.className).toContain('line-through');
    expect(screen.getByText('Promo : Fêtes (-20 %)')).toBeInTheDocument();
  });
});
