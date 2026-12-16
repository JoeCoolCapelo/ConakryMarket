import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import api from '../services/api';
import Reglages from '../pages/dashboard/Reglages';
import { boutiqueApi, monterDashboard, repondreGet, erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const pages = <Route path="reglages" element={<Reglages />} />;
const ecrire = vi.fn();

const boutique = () => boutiqueApi({
  boutique: {
    slug: 'chez-fanta', nom: 'Chez Fanta', logo_url: null, banniere_url: null, couleur_principale: '#EA580C',
    description: 'Mode', telephone: '+224620000000', whatsapp: null, adresse: null, ville: 'Conakry',
    photos_accueil: [], cadrage_accueil: 'centre', assombrissement_accueil: 'moyen',
    titre_accueil: null, sous_titre_accueil: null, texte_bouton_accueil: null,
    facebook_url: null, instagram_url: null, tiktok_url: null, email_contact: null, horaires: null, infos_livraison: null,
  },
  moyens_paiement: [{ type: 'especes_livraison', numero: null, actif: true }, { type: 'orange_money', numero: '+224620111111', actif: false }],
});

describe('Reglages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ecrire.mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: ecrire }, configurable: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    repondreGet(api, { '/marchand/boutique': boutique() });
  });

  it('sans confirmation, le slug n\'est pas modifié', async () => {
    window.confirm.mockReturnValue(false);
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Adresse de la boutique'), { target: { value: 'fanta-mode' } });
    fireEvent.click(screen.getByRole('button', { name: 'Changer l\'adresse' }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("L'ancien lien /b/chez-fanta cessera de fonctionner"));
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('après confirmation, le slug est changé et « Copier » donne le nouveau lien', async () => {
    api.patch.mockResolvedValue({ data: { slug: 'fanta-mode', lien: '/b/fanta-mode' } });
    localStorage.setItem('lien-partage:chez-fanta', '1');
    const { store } = monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Adresse de la boutique'), { target: { value: 'Fanta-Mode' } });
    fireEvent.click(screen.getByRole('button', { name: 'Changer l\'adresse' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/boutique/slug', { slug: 'fanta-mode' }, { silencieux: true }));
    await waitFor(() => expect(store.getState().auth.boutique.slug).toBe('fanta-mode'));
    expect(store.getState().auth.boutique.id).toBe('b1');
    fireEvent.click(screen.getAllByRole('button', { name: /copier/i })[0]);
    await waitFor(() => expect(ecrire).toHaveBeenCalledWith('http://localhost:3000/b/fanta-mode'));
    expect(localStorage.getItem('lien-partage:chez-fanta')).toBeNull();
    await waitFor(() => expect(localStorage.getItem('lien-partage:fanta-mode')).toBe('1'));
  });

  it('un slug déjà pris affiche le message de l\'API', async () => {
    api.patch.mockRejectedValue(erreurApi(409, { code: 'SLUG_PRIS', message: 'Cette adresse est déjà utilisée.' }));
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Adresse de la boutique'), { target: { value: 'prise' } });
    fireEvent.click(screen.getByRole('button', { name: 'Changer l\'adresse' }));
    expect(await screen.findByText('Cette adresse est déjà utilisée.')).toBeInTheDocument();
  });

  it('envoie les trois moyens de paiement en un seul PUT', async () => {
    api.put.mockResolvedValue({ data: { moyens_paiement: [] } });
    monterDashboard('/dashboard/reglages', pages);
    await screen.findByLabelText('Adresse de la boutique');
    fireEvent.click(screen.getByLabelText('Activer MTN MoMo'));
    fireEvent.change(screen.getByLabelText('Numéro MTN MoMo'), { target: { value: '664222222' } });
    fireEvent.click(screen.getByLabelText('Activer Orange Money'));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les moyens de paiement' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith('/marchand/boutique/moyens-paiement', {
      moyens: [
        { type: 'especes_livraison', numero: null, actif: true },
        { type: 'orange_money', numero: '+224620111111', actif: true },
        { type: 'mtn_momo', numero: '+224664222222', actif: true },
      ],
    }, { silencieux: true });
  });

  it('enregistre les informations (champs vides envoyés tels quels pour être effacés)', async () => {
    api.patch.mockResolvedValue({ data: boutique() });
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Nom de la boutique'), { target: { value: 'Fanta Mode' } });
    fireEvent.change(screen.getByLabelText('Ville'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les informations' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    const [url, corps, config] = api.patch.mock.calls[0];
    expect(url).toBe('/marchand/boutique');
    expect(corps).toMatchObject({ nom: 'Fanta Mode', ville: '', description: 'Mode', telephone: '+224620000000', whatsapp: '', adresse: '' });
    expect(config).toEqual({ silencieux: true });
  });

  it('la couleur suit le sélecteur et le code hexadécimal', async () => {
    api.patch.mockResolvedValue({ data: boutique() });
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Code hexadécimal'), { target: { value: '#112233' } });
    expect(screen.getByLabelText('Couleur principale')).toHaveValue('#112233');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer l\'apparence' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/boutique', expect.objectContaining({ couleur_principale: '#112233' }), { silencieux: true }));
  });

  it('enregistre l’accueil : photos, cadrage, assombrissement et textes', async () => {
    api.patch.mockResolvedValue({ data: boutique() });
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText("Titre d'accroche"), { target: { value: 'La mode de Kaloum' } });
    fireEvent.change(screen.getByLabelText('Texte du bouton'), { target: { value: 'Découvrir' } });
    fireEvent.click(screen.getByLabelText('Haut'));
    fireEvent.click(screen.getByLabelText('Fort'));
    fireEvent.click(screen.getByRole('button', { name: "Enregistrer l'accueil" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch.mock.calls[0][1]).toEqual({
      titre_accueil: 'La mode de Kaloum', sous_titre_accueil: '', texte_bouton_accueil: 'Découvrir',
      photos_accueil: [], cadrage_accueil: 'haut', assombrissement_accueil: 'fort',
    });
  });

  it('une ancienne bannière apparaît comme première photo de l’accueil', async () => {
    const b = boutique();
    b.boutique.banniere_url = 'https://res.cloudinary.com/x/a.jpg';
    repondreGet(api, { '/marchand/boutique': b });
    monterDashboard('/dashboard/reglages', pages);
    expect(await screen.findByAltText('Image 1')).toBeInTheDocument();
    expect(screen.queryByAltText('Image 2')).not.toBeInTheDocument();
  });

  it('les flèches changent l’ordre des photos de l’accueil', async () => {
    const b = boutique();
    b.boutique.photos_accueil = ['https://res.cloudinary.com/x/a.jpg', 'https://res.cloudinary.com/x/b.jpg'];
    repondreGet(api, { '/marchand/boutique': b });
    api.patch.mockResolvedValue({ data: b });
    monterDashboard('/dashboard/reglages', pages);
    const reculer = await screen.findByRole('button', { name: "Reculer l'image 1" });
    expect(screen.queryByRole('button', { name: "Avancer l'image 1" })).not.toBeInTheDocument();
    fireEvent.click(reculer);
    fireEvent.click(screen.getByRole('button', { name: "Enregistrer l'accueil" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch.mock.calls[0][1].photos_accueil).toEqual(['https://res.cloudinary.com/x/b.jpg', 'https://res.cloudinary.com/x/a.jpg']);
  });

  it('les réseaux reviennent normalisés par le serveur et s’affichent tels quels', async () => {
    const normalisee = boutique();
    normalisee.boutique.instagram_url = 'https://www.instagram.com/chez.fanta';
    api.patch.mockResolvedValue({ data: normalisee });
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Instagram'), { target: { value: '@chez.fanta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les réseaux' }));
    await waitFor(() => expect(screen.getByLabelText('Instagram')).toHaveValue('https://www.instagram.com/chez.fanta'));
    expect(api.patch.mock.calls[0][1]).toEqual({ facebook_url: '', instagram_url: '@chez.fanta', tiktok_url: '', email_contact: '' });
  });

  it('un lien refusé affiche l’erreur sous le champ', async () => {
    api.patch.mockRejectedValue(erreurApi(400, { code: 'VALIDATION', erreurs: [{ champ: 'facebook_url', message: 'Lien Facebook invalide' }] }));
    monterDashboard('/dashboard/reglages', pages);
    fireEvent.change(await screen.findByLabelText('Facebook'), { target: { value: 'https://pirate.gn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les réseaux' }));
    expect(await screen.findByText('Lien Facebook invalide')).toBeInTheDocument();
  });

  it('enregistre les infos pratiques et propose de voir la vitrine', async () => {
    api.patch.mockResolvedValue({ data: boutique() });
    monterDashboard('/dashboard/reglages', pages);
    expect(await screen.findByRole('link', { name: /Voir ma vitrine/ })).toHaveAttribute('href', '/b/chez-fanta');
    fireEvent.change(screen.getByLabelText("Horaires d'ouverture"), { target: { value: '9h–19h' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les infos pratiques' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/marchand/boutique', { horaires: '9h–19h', infos_livraison: '' }, { silencieux: true }));
  });
});
