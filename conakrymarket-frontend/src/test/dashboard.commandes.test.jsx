import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import Commandes from '../pages/dashboard/Commandes';
import CommandeDetail from '../pages/dashboard/CommandeDetail';
import Clients from '../pages/dashboard/Clients';
import Avis from '../pages/dashboard/Avis';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));


const commande = (statut = 'nouvelle') => ({
  commande: {
    id: 'c1', numero: 12, reference: 'CMD-0012', statut, montant_total: 150000, mode_paiement: 'orange_money',
    cree_le: '2026-12-01T10:00:00.000Z', modifie_le: '2026-12-01T10:00:00.000Z',
    client: { id: 'k1', nom: 'Aïssatou Diallo', telephone: '+224620000000', email: null, ville: 'Conakry', quartier: 'Kaloum', details: 'Près du marché, portail bleu' },
    articles: [{ id: 'a1', produit_id: 'p1', nom: 'Robe wax', prix_unitaire: 75000, quantite: 2, sous_total: 150000 }],
    historique: [{ statut: 'nouvelle', date: '2026-12-01T10:00:00.000Z', par: 'systeme' }],
    lien_suivi: '/b/chez-fanta/suivi/abc',
  },
});

const monterDetail = () => render(
  <MemoryRouter initialEntries={['/dashboard/commandes/c1']}>
    <Routes><Route path="/dashboard/commandes/:id" element={<CommandeDetail />} /></Routes>
  </MemoryRouter>
);

describe('CommandeDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('le vendeur voit où livrer et peut appeler ou écrire au client sur WhatsApp', async () => {
    api.get.mockResolvedValue({ data: commande() });
    monterDetail();
    expect(await screen.findByRole('link', { name: 'Appeler' })).toHaveAttribute('href', 'tel:+224620000000');
    const wa = screen.getByRole('link', { name: 'WhatsApp' });
    expect(wa.getAttribute('href')).toBe(
      `https://wa.me/224620000000?text=${encodeURIComponent('Bonjour Aïssatou Diallo, je vous contacte au sujet de votre commande CMD-0012.')}`
    );
    expect(wa).toHaveAttribute('target', '_blank');
    expect(screen.getByText('Kaloum, Conakry')).toBeInTheDocument();
    expect(screen.getByText('Près du marché, portail bleu')).toBeInTheDocument();
  });

  it('un 409 STATUT_CONFLIT recharge la commande et affiche le statut renvoyé par le rechargement', async () => {
    api.get.mockResolvedValueOnce({ data: commande('nouvelle') }).mockResolvedValueOnce({ data: commande('confirmee') });
    api.patch.mockRejectedValue(erreurApi(409, { code: 'STATUT_CONFLIT', message: 'Le statut de la commande a changé entre-temps.' }));
    monterDetail();
    expect(await screen.findByTestId('statut-commande')).toHaveTextContent('Nouvelle');
    fireEvent.click(screen.getByRole('button', { name: 'Livrée' }));
    expect(await screen.findByText('La commande a été modifiée entre-temps')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenLastCalledWith('/marchand/commandes/c1');
    expect(screen.getByTestId('statut-commande')).toHaveTextContent('Confirmée');
    expect(api.patch).toHaveBeenCalledWith('/marchand/commandes/c1/statut', { statut: 'livree' }, { silencieux: true });
  });

  it('un 409 TRANSITION_INVALIDE recharge aussi la commande', async () => {
    api.get.mockResolvedValueOnce({ data: commande('nouvelle') }).mockResolvedValueOnce({ data: commande('livree') });
    api.patch.mockRejectedValue(erreurApi(409, { code: 'TRANSITION_INVALIDE', message: 'Transition impossible.' }));
    monterDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Payée' }));
    expect(await screen.findByText('La commande a été modifiée entre-temps')).toBeInTheDocument();
    expect(screen.getByTestId('statut-commande')).toHaveTextContent('Livrée');
  });

  it('une commande livrée n\'affiche aucun bouton de changement de statut', async () => {
    api.get.mockResolvedValue({ data: commande('livree') });
    monterDetail();
    await screen.findByText('CMD-0012');
    expect(screen.queryByRole('button', { name: /Confirmée|Payée|Livrée|Annuler/ })).not.toBeInTheDocument();
  });

  it('une commande annulée n\'affiche aucun bouton non plus', async () => {
    api.get.mockResolvedValue({ data: commande('annulee') });
    monterDetail();
    await screen.findByText('CMD-0012');
    expect(screen.queryByRole('button', { name: /Confirmée|Payée|Livrée|Annuler/ })).not.toBeInTheDocument();
  });

  it('une commande nouvelle propose confirmée, payée, livrée et annulée', async () => {
    api.get.mockResolvedValue({ data: commande('nouvelle') });
    monterDetail();
    for (const nom of ['Confirmée', 'Payée', 'Livrée', 'Annuler la commande']) {
      expect(await screen.findByRole('button', { name: nom })).toBeInTheDocument();
    }
  });

  it('une commande payée ne propose plus confirmée ni payée, mais livrée et annulée', async () => {
    api.get.mockResolvedValue({ data: commande('payee') });
    monterDetail();
    await screen.findByRole('button', { name: 'Livrée' });
    expect(screen.queryByRole('button', { name: 'Confirmée' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Payée' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Annuler la commande' })).toBeInTheDocument();
  });

  it('l\'annulation demande une confirmation', async () => {
    api.get.mockResolvedValue({ data: commande('nouvelle') });
    api.patch.mockResolvedValue({ data: commande('annulee') });
    window.confirm.mockReturnValueOnce(false);
    monterDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la commande' }));
    expect(api.patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la commande' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/commandes/c1/statut', { statut: 'annulee' }, { silencieux: true }));
    await waitFor(() => expect(screen.getByTestId('statut-commande')).toHaveTextContent('Annulée'));
  });

  it('affiche le client, les articles et le total', async () => {
    api.get.mockResolvedValue({ data: commande('nouvelle') });
    monterDetail();
    expect(await screen.findByText('Aïssatou Diallo')).toBeInTheDocument();
    expect(screen.getByText('Robe wax')).toBeInTheDocument();
    expect(screen.getAllByText('150 000 GNF').length).toBeGreaterThan(0);
  });

  it('chaque article montre la photo du produit, qui s\'ouvre en grand ; sans photo, un emplacement vide', async () => {
    const donnees = commande('nouvelle');
    donnees.commande.articles = [
      { id: 'a1', produit_id: 'p1', nom: 'Robe wax', prix_unitaire: 75000, quantite: 1, sous_total: 75000, image: 'https://res.cloudinary.com/demo/image/upload/v1/robe.jpg' },
      { id: 'a2', produit_id: null, nom: 'Sac supprimé', prix_unitaire: 75000, quantite: 1, sous_total: 75000, image: null },
    ];
    api.get.mockResolvedValue({ data: donnees });
    monterDetail();
    const photo = await screen.findByRole('img', { name: 'Robe wax' });
    expect(photo.getAttribute('src')).toContain('robe.jpg');
    const lien = screen.getByRole('link', { name: /Voir la photo de Robe wax/ });
    expect(lien).toHaveAttribute('href', 'https://res.cloudinary.com/demo/image/upload/v1/robe.jpg');
    expect(lien).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('img', { name: 'Sac supprimé' })).not.toBeInTheDocument();
    expect(screen.getByTestId('sans-photo-a2')).toBeInTheDocument();
  });
});

const liste = (commandes, total = commandes.length) => ({ commandes, total, page: 1, par_page: 20 });
const ligne = (id, numero, statut = 'nouvelle') => ({
  id, numero, reference: `CMD-${String(numero).padStart(4, '0')}`, client_nom: `Client ${numero}`, client_telephone: '+224620000000',
  montant_total: 10000, mode_paiement: 'especes_livraison', statut, cree_le: '2026-12-01T10:00:00.000Z',
});

describe('Commandes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('liste les commandes avec un badge « Nouvelle » et un lien vers le détail', async () => {
    api.get.mockResolvedValue({ data: liste([ligne('c1', 1, 'nouvelle'), ligne('c2', 2, 'livree')]) });
    render(<MemoryRouter><Commandes /></MemoryRouter>);
    expect(await screen.findByText('CMD-0001')).toBeInTheDocument();
    const rangee = screen.getByText('CMD-0001').closest('[data-commande]');
    expect(within(rangee).getByText('Nouvelle')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /CMD-0001/ })).toHaveAttribute('href', '/dashboard/commandes/c1');
    expect(api.get).toHaveBeenCalledWith('/marchand/commandes', { params: { page: 1, par_page: 20 } });
  });

  it('filtre par statut et par recherche, et revient à la page 1', async () => {
    api.get.mockResolvedValue({ data: liste([ligne('c1', 1)], 45) });
    render(<MemoryRouter><Commandes /></MemoryRouter>);
    await screen.findByText('CMD-0001');
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/commandes', { params: { page: 2, par_page: 20 } }));
    fireEvent.change(screen.getByLabelText('Filtrer par statut'), { target: { value: 'payee' } });
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/commandes', { params: { statut: 'payee', page: 1, par_page: 20 } }));
    fireEvent.change(screen.getByLabelText('Rechercher une commande'), { target: { value: '620000000' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/commandes', { params: { statut: 'payee', q: '620000000', page: 1, par_page: 20 } }));
  });

  it('sans commande, affiche un message vide', async () => {
    api.get.mockResolvedValue({ data: liste([]) });
    render(<MemoryRouter><Commandes /></MemoryRouter>);
    expect(await screen.findByText('Aucune commande')).toBeInTheDocument();
  });
});

describe('Clients', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche nom, téléphone, nombre de commandes et total des achats, et cherche', async () => {
    api.get.mockResolvedValue({ data: { clients: [{ id: 'k1', nom: 'Aïssatou Diallo', telephone: '+224620000000', email: null, adresse: null, nb_commandes: 3, total_achats: 450000 }], total: 1, page: 1, par_page: 20 } });
    render(<MemoryRouter><Clients /></MemoryRouter>);
    expect(await screen.findByText('Aïssatou Diallo')).toBeInTheDocument();
    expect(screen.getByText('+224620000000')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('450 000 GNF')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Rechercher un client'), { target: { value: 'Diallo' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/clients', { params: { q: 'Diallo', page: 1, par_page: 20 } }));
  });
});

describe('Avis', () => {
  beforeEach(() => vi.clearAllMocks());

  const avis = (masque) => ({ id: 'v1', produit: { id: 'p1', nom: 'Robe wax' }, nom_client: 'Mariama', note: 4, commentaire: 'Très belle robe', masque, cree_le: '2026-12-01T10:00:00.000Z' });

  it('masque un avis puis le réaffiche', async () => {
    api.get.mockResolvedValue({ data: { avis: [avis(false)], total: 1, page: 1, par_page: 20 } });
    api.patch.mockResolvedValue({ data: { avis: avis(true), note_moyenne: 0 } });
    render(<MemoryRouter><Avis /></MemoryRouter>);
    expect(await screen.findByText('Très belle robe')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Masquer' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/avis/v1', { masque: true }, { silencieux: true }));
    expect(await screen.findByRole('button', { name: 'Afficher' })).toBeInTheDocument();
  });

  it('filtre les avis masqués', async () => {
    api.get.mockResolvedValue({ data: { avis: [], total: 0, page: 1, par_page: 20 } });
    render(<MemoryRouter><Avis /></MemoryRouter>);
    await screen.findByText('Aucun avis');
    fireEvent.change(screen.getByLabelText('Filtrer les avis'), { target: { value: 'true' } });
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/avis', { params: { masque: 'true', page: 1, par_page: 20 } }));
  });
});
