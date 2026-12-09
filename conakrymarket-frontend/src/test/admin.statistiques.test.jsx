import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import Statistiques from '../pages/admin/Statistiques';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
// Chart.js a besoin d'un vrai canvas : on vérifie seulement que les graphiques reçoivent les données de l'API.
vi.mock('react-chartjs-2', () => {
  const faux = (nom) => ({ data }) => <div data-testid={`graphique-${nom}`}>{JSON.stringify(data.datasets[0].data)}</div>;
  return { Line: faux('revenus'), Bar: faux('inscriptions'), Doughnut: faux('statuts') };
});

const mois = (n, valeur) => Array.from({ length: n }, (_, i) => ({ mois: `2026-${String(i + 1).padStart(2, '0')}`, ...valeur(i) }));

describe('Statistiques (admin)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('affiche totaux, paiements en attente, boutiques bientôt expirées et graphiques', async () => {
    api.get.mockResolvedValue({
      data: {
        boutiques: { total: 5, par_statut: { essai: 2, active: 1, alerte: 1, suspendue: 0, bloquee: 1 } },
        demandes_en_attente: 3,
        revenus_par_mois: mois(12, (i) => ({ montant: i === 11 ? '150000' : 0 })),
        inscriptions_par_mois: mois(12, (i) => ({ nombre: i })),
        bientot_expirees: [{ id: 'b9', nom: 'Chez Mariam', slug: 'chez-mariam', statut: 'alerte', echeance: '2026-12-12T00:00:00.000Z', jours_restants: 3 }],
        totaux: { produits: 40, commandes: 12, chiffre_affaires_boutiques: 2500000 },
      },
    });
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Statistiques /></MemoryRouter>);
    expect(await screen.findByText('2 500 000 GNF')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/admin/stats');
    expect(screen.getByRole('link', { name: /Paiements en attente/ })).toHaveAttribute('href', '/admin/abonnements');
    expect(screen.getByRole('link', { name: 'Chez Mariam' })).toHaveAttribute('href', '/admin/boutiques/b9');
    expect(screen.getByText('3 jours restants')).toBeInTheDocument();
    expect(screen.getByTestId('graphique-statuts')).toHaveTextContent('[2,1,1,0,1]');
    expect(screen.getByTestId('graphique-revenus')).toHaveTextContent('150000]');
    expect(screen.getByTestId('graphique-inscriptions')).toBeInTheDocument();
  });
});
