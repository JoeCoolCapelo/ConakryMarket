import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import api from '../services/api';
import Abonnement from '../pages/dashboard/Abonnement';
import Bloquee from '../pages/dashboard/Bloquee';
import { boutiqueApi, monterDashboard, repondreGet, erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const FORMULES = [
  { id: 'f1', nom: 'Essentiel', prix_mensuel: 50000, prix_annuel: 500000, max_produits: 20, retirer_mention: false },
  { id: 'f2', nom: 'Pro', prix_mensuel: 150000, prix_annuel: 1500000, max_produits: 200, retirer_mention: true },
];

const abonnement = (surcharge = {}) => ({
  statut: 'essai', date_fin_essai: '2026-12-20T00:00:00.000Z', date_fin_abonnement: null, jours_restants: 11,
  formule: { id: 'f1', nom: 'Essentiel', max_produits: 20 }, demande_en_attente: null, historique: [],
  formules: FORMULES, paiement: { numero_orange_money: '+224620999999' }, ...surcharge,
});

const pages = [
  <Route key="a" path="abonnement" element={<Abonnement />} />,
  <Route key="p" path="produits" element={<div>Page produits</div>} />,
  <Route key="b" path="bloquee" element={<Bloquee />} />,
];

const reponses = (extra = {}) => ({ '/marchand/boutique': boutiqueApi(), '/marchand/abonnement': abonnement(), ...extra });
const suspendue = () => erreurApi(403, { code: 'BOUTIQUE_SUSPENDUE', message: 'Boutique suspendue.' });

describe('Abonnement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sans numéro Orange Money configuré : message d\'indisponibilité et pas de formulaire', async () => {
    repondreGet(api, reponses({ '/marchand/abonnement': abonnement({ paiement: { numero_orange_money: null } }) }));
    monterDashboard('/dashboard/abonnement', pages);
    expect(await screen.findByText('Paiement momentanément indisponible')).toBeInTheDocument();
    expect(screen.queryByLabelText('Référence du paiement')).not.toBeInTheDocument();
  });

  it('une demande en attente remplace le formulaire', async () => {
    const demande = { id: 'd1', formule: { id: 'f2', nom: 'Pro' }, duree: 'annuel', montant: 1500000, reference: 'OM123', cree_le: '2026-12-08T10:00:00.000Z' };
    repondreGet(api, reponses({ '/marchand/abonnement': abonnement({ demande_en_attente: demande }) }));
    monterDashboard('/dashboard/abonnement', pages);
    expect(await screen.findByText(/en attente de validation/i)).toBeInTheDocument();
    expect(screen.getByText('OM123')).toBeInTheDocument();
    expect(screen.queryByLabelText('Référence du paiement')).not.toBeInTheDocument();
  });

  it('affiche la note de l\'administrateur comme motif de refus', async () => {
    const refus = { id: 'd0', formule_nom: 'Essentiel', duree: 'mensuel', montant: 50000, statut: 'refuse', reference: 'XX', date_debut: null, date_fin: null, note: null, note_admin: 'Référence introuvable', cree_le: '2026-12-01T10:00:00.000Z' };
    repondreGet(api, reponses({ '/marchand/abonnement': abonnement({ historique: [refus] }) }));
    monterDashboard('/dashboard/abonnement', pages);
    expect(await screen.findByText(/Référence introuvable/)).toBeInTheDocument();
  });

  it('calcule le montant à l\'écran : Pro annuel = 1 500 000 GNF, avec les instructions Orange Money', async () => {
    repondreGet(api, reponses());
    monterDashboard('/dashboard/abonnement', pages);
    fireEvent.change(await screen.findByLabelText('Formule'), { target: { value: 'f2' } });
    fireEvent.change(screen.getByLabelText('Durée'), { target: { value: 'annuel' } });
    expect(screen.getByText('Envoyez 1 500 000 GNF par Orange Money au +224620999999')).toBeInTheDocument();
  });

  it('formule en promo : prix barré, badge et montant annoncé au prix promo', async () => {
    const promo = { pourcentage: 20, libelle: null, fin: '2026-12-31T20:00:00.000Z' };
    const formules = [FORMULES[0], { ...FORMULES[1], promo, prix_mensuel_promo: 120000, prix_annuel_promo: 1200000 }];
    repondreGet(api, reponses({ '/marchand/abonnement': abonnement({ formules }) }));
    monterDashboard('/dashboard/abonnement', pages);
    fireEvent.change(await screen.findByLabelText('Formule'), { target: { value: 'f2' } });
    expect(screen.getByText('150 000 GNF')).toHaveClass('line-through');
    expect(screen.getAllByText('120 000 GNF').length).toBeGreaterThan(0);
    expect(screen.getByText(/-20 % · jusqu'au 31 déc\./)).toBeInTheDocument();
    expect(screen.getByText('Envoyez 120 000 GNF par Orange Money au +224620999999')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Durée'), { target: { value: 'annuel' } });
    expect(screen.getByText('Envoyez 1 200 000 GNF par Orange Money au +224620999999')).toBeInTheDocument();
  });

  it('promo active mais prix promo nul pour cette durée : prix normal sans barré', async () => {
    const promo = { pourcentage: 20, libelle: null, fin: '2026-12-31T20:00:00.000Z' };
    const formules = [{ ...FORMULES[0], promo, prix_mensuel_promo: null, prix_annuel_promo: 400000 }];
    repondreGet(api, reponses({ '/marchand/abonnement': abonnement({ formules }) }));
    monterDashboard('/dashboard/abonnement', pages);
    expect(await screen.findByText('Envoyez 50 000 GNF par Orange Money au +224620999999')).toBeInTheDocument();
    expect(screen.queryByText(/jusqu'au/)).not.toBeInTheDocument();
  });

  it('envoie la demande avec la formule, la durée et la référence', async () => {
    repondreGet(api, reponses());
    api.post.mockResolvedValue({ data: { demande: {} } });
    monterDashboard('/dashboard/abonnement', pages);
    fireEvent.change(await screen.findByLabelText('Formule'), { target: { value: 'f2' } });
    fireEvent.change(screen.getByLabelText('Durée'), { target: { value: 'annuel' } });
    fireEvent.change(screen.getByLabelText('Référence du paiement'), { target: { value: 'OM987654' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/marchand/abonnement/demandes', { formule_id: 'f2', duree: 'annuel', reference: 'OM987654' }, { silencieux: true }));
  });

  it('demande envoyée mais rechargement en échec : pas de faux message d erreur', async () => {
    let lectures = 0;
    api.get.mockImplementation(async (url) => {
      if (url === '/marchand/boutique') return { data: boutiqueApi(), headers: {} };
      if (url === '/marchand/abonnement') {
        lectures += 1;
        if (lectures > 1) throw erreurApi(500, {});
        return { data: abonnement() };
      }
      throw new Error(`URL inattendue ${url}`);
    });
    api.post.mockResolvedValue({ data: { demande: {} } });
    monterDashboard('/dashboard/abonnement', pages);
    fireEvent.change(await screen.findByLabelText('Référence du paiement'), { target: { value: 'OM1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande' }));
    await waitFor(() => expect(lectures).toBeGreaterThan(1));
    await new Promise((r) => setTimeout(r, 50)); // laisse le catch éventuel s'exécuter
    expect(screen.getByLabelText('Référence du paiement')).toHaveValue('');
    expect(screen.queryByText(/Impossible d'envoyer la demande/)).not.toBeInTheDocument();
  });

  it('DEMANDE_EN_ATTENTE affiche le message de l\'API', async () => {
    repondreGet(api, reponses());
    api.post.mockRejectedValue(erreurApi(409, { code: 'DEMANDE_EN_ATTENTE', message: 'Une demande de paiement est déjà en attente de validation.' }));
    monterDashboard('/dashboard/abonnement', pages);
    fireEvent.change(await screen.findByLabelText('Référence du paiement'), { target: { value: 'OM987654' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande' }));
    expect(await screen.findAllByText('Une demande de paiement est déjà en attente de validation.')).not.toHaveLength(0);
  });
});

describe('Suspension et blocage (sans boucle de redirection)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('un 403 BOUTIQUE_SUSPENDUE sur /dashboard/produits mène à /dashboard/abonnement, qui se charge avec le bandeau « Boutique suspendue »', async () => {
    repondreGet(api, reponses({ '/marchand/boutique': suspendue(), '/marchand/abonnement': abonnement({ statut: 'suspendue', jours_restants: null }) }));
    monterDashboard('/dashboard/produits', pages);
    expect(await screen.findByLabelText('Formule')).toBeInTheDocument();
    expect(screen.getByText('Boutique suspendue')).toBeInTheDocument();
    expect(screen.queryByText('Page produits')).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/marchand/abonnement');
  });

  it('sur la page Abonnement d\'une boutique suspendue, le refus de GET /boutique ne casse ni ne boucle', async () => {
    repondreGet(api, reponses({ '/marchand/boutique': suspendue(), '/marchand/abonnement': abonnement({ statut: 'suspendue', jours_restants: null }) }));
    monterDashboard('/dashboard/abonnement', pages);
    expect(await screen.findByLabelText('Formule')).toBeInTheDocument();
    expect(screen.getByText('Boutique suspendue')).toBeInTheDocument();
    await waitFor(() => expect(api.get.mock.calls.filter(([u]) => u === '/marchand/boutique')).toHaveLength(1));
  });

  it('un 403 BOUTIQUE_BLOQUEE mène à la page « bloquée » sans autre appel API', async () => {
    repondreGet(api, reponses({ '/marchand/boutique': erreurApi(403, { code: 'BOUTIQUE_BLOQUEE', message: 'Boutique bloquée.' }) }));
    monterDashboard('/dashboard/produits', pages);
    expect(await screen.findByText('Votre boutique est bloquée par ConakryMarket. Contactez le support pour en savoir plus.')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('/dashboard/bloquee s\'affiche sans aucun appel API', async () => {
    repondreGet(api, {});
    monterDashboard('/dashboard/bloquee', pages);
    expect(await screen.findByText('Votre boutique est bloquée par ConakryMarket. Contactez le support pour en savoir plus.')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
