import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '../services/api';
import Formules from '../pages/admin/Formules';
import { erreurApi } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const formule = (surcharge = {}) => ({
  id: 'f1', nom: 'Essentiel', prix_mensuel: 50000, prix_annuel: 500000, max_produits: 20,
  retirer_mention: false, domaine_perso: false, actif: true, ordre: 1, nb_boutiques: 3, ...surcharge,
});

describe('Formules (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche le tableau des formules', async () => {
    api.get.mockResolvedValue({ data: { formules: [formule(), formule({ id: 'f2', nom: 'Pro', prix_mensuel: 120000, max_produits: null })] } });
    render(<Formules />);
    expect(await screen.findByText('Essentiel')).toBeInTheDocument();
    expect(screen.getByText('120 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('Illimité')).toBeInTheDocument();
  });

  it('un nombre maximum de produits laissé vide est envoyé comme null', async () => {
    api.get.mockResolvedValue({ data: { formules: [] } });
    api.post.mockResolvedValue({ data: { formule: formule({ nom: 'Pro' }) } });
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle formule' }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Prix mensuel (GNF)'), { target: { value: '100000' } });
    fireEvent.change(screen.getByLabelText('Prix annuel (GNF)'), { target: { value: '1000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/admin/formules',
      { nom: 'Pro', prix_mensuel: 100000, prix_annuel: 1000000, max_produits: null, retirer_mention: false, domaine_perso: false, actif: true, ordre: 0 },
      { silencieux: true }
    ));
  });

  it('un 409 DERNIERE_FORMULE_ACTIVE affiche le message de l\'API', async () => {
    api.get.mockResolvedValue({ data: { formules: [formule()] } });
    api.patch.mockRejectedValue(erreurApi(409, { code: 'DERNIERE_FORMULE_ACTIVE', message: 'Impossible de désactiver la dernière formule active.' }));
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
    fireEvent.click(screen.getByLabelText('Formule active'));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Impossible de désactiver la dernière formule active.')).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith('/admin/formules/f1', expect.objectContaining({ actif: false, max_produits: 20 }), { silencieux: true });
  });

  it('un 409 FORMULE_EXISTANTE affiche le message de l\'API à la création', async () => {
    api.get.mockResolvedValue({ data: { formules: [] } });
    api.post.mockRejectedValue(erreurApi(409, { code: 'FORMULE_EXISTANTE', message: 'Une formule porte déjà ce nom.' }));
    render(<Formules />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle formule' }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Prix mensuel (GNF)'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Prix annuel (GNF)'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Une formule porte déjà ce nom.')).toBeInTheDocument();
  });

  describe('promotion', () => {
    const futur = (jours) => new Date(Date.now() + jours * 86_400_000).toISOString();
    const promo = (o = {}) => ({ pourcentage: 20, libelle: 'Offre de lancement', debut: futur(-1), fin: futur(10), ...o });

    it('affiche l\'état de la promo : en cours, programmée, terminée, aucune', async () => {
      api.get.mockResolvedValue({ data: { formules: [
        formule({ id: 'a', nom: 'Alpha', promo: promo() }),
        formule({ id: 'b', nom: 'Beta', promo: promo({ debut: futur(2), fin: futur(9) }) }),
        formule({ id: 'c', nom: 'Gamma', promo: promo({ debut: futur(-9), fin: futur(-2) }) }),
        formule({ id: 'd', nom: 'Delta', promo: null }),
      ] } });
      render(<Formules />);
      await screen.findByText('Alpha');
      expect(screen.getByText('-20 % · en cours')).toBeInTheDocument();
      expect(screen.getByText('-20 % · programmée')).toBeInTheDocument();
      expect(screen.getByText('-20 % · terminée')).toBeInTheDocument();
    });

    it('enregistre une promo : PATCH avec promo (dates en ISO)', async () => {
      api.get.mockResolvedValue({ data: { formules: [formule()] } });
      api.patch.mockResolvedValue({ data: { formule: formule() } });
      render(<Formules />);
      fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
      expect(screen.getByText('Aucune promotion')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Réduction (%)'), { target: { value: '25' } });
      fireEvent.change(screen.getByLabelText('Libellé de la promo'), { target: { value: 'Offre de lancement' } });
      fireEvent.change(screen.getByLabelText('Début de la promo'), { target: { value: '2026-12-20T08:00' } });
      fireEvent.change(screen.getByLabelText('Fin de la promo'), { target: { value: '2026-12-31T20:00' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(api.patch).toHaveBeenCalled());
      const [url, corps, config] = api.patch.mock.calls[0];
      expect(url).toBe('/admin/formules/f1');
      expect(config).toEqual({ silencieux: true });
      expect(corps.promo).toEqual({
        pourcentage: 25, libelle: 'Offre de lancement',
        debut: new Date('2026-12-20T08:00').toISOString(), fin: new Date('2026-12-31T20:00').toISOString(),
      });
    });

    it('sans promo saisie, le PATCH n\'envoie pas de promo', async () => {
      api.get.mockResolvedValue({ data: { formules: [formule()] } });
      api.patch.mockResolvedValue({ data: { formule: formule() } });
      render(<Formules />);
      fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(api.patch).toHaveBeenCalled());
      expect(api.patch.mock.calls[0][1]).not.toHaveProperty('promo');
    });

    it('affiche chaque erreur de validation de la promo sous son champ', async () => {
      api.get.mockResolvedValue({ data: { formules: [formule()] } });
      api.patch.mockRejectedValue(erreurApi(400, {
        code: 'VALIDATION', message: 'Données invalides',
        erreurs: [
          { champ: 'body.promo.pourcentage', message: 'Le pourcentage doit être compris entre 5 et 90.' },
          { champ: 'body.promo.debut', message: 'Date invalide (format ISO attendu).' },
          { champ: 'body.promo.fin', message: 'La fin doit être postérieure au début.' },
          { champ: 'body.promo.libelle', message: 'Le libellé ne peut pas dépasser 40 caractères.' },
        ],
      }));
      render(<Formules />);
      fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
      fireEvent.change(screen.getByLabelText('Réduction (%)'), { target: { value: '50' } });
      fireEvent.change(screen.getByLabelText('Début de la promo'), { target: { value: '2026-12-20T08:00' } });
      fireEvent.change(screen.getByLabelText('Fin de la promo'), { target: { value: '2026-12-31T20:00' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      expect(await screen.findByText('Le pourcentage doit être compris entre 5 et 90.')).toBeInTheDocument();
      expect(screen.getByText('Date invalide (format ISO attendu).')).toBeInTheDocument();
      expect(screen.getByText('La fin doit être postérieure au début.')).toBeInTheDocument();
      expect(screen.getByText('Le libellé ne peut pas dépasser 40 caractères.')).toBeInTheDocument();
    });

    it('« Retirer la promo » demande confirmation puis envoie promo: null', async () => {
      vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
      api.get.mockResolvedValue({ data: { formules: [formule({ promo: promo() })] } });
      api.patch.mockResolvedValue({ data: { formule: formule() } });
      render(<Formules />);
      fireEvent.click(await screen.findByRole('button', { name: 'Modifier Essentiel' }));
      expect(screen.getByLabelText('Réduction (%)')).toHaveValue(20);
      fireEvent.click(screen.getByRole('button', { name: 'Retirer la promo' }));
      expect(api.patch).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Retirer la promo' }));
      await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/formules/f1', { promo: null }, { silencieux: true }));
    });
  });
});
