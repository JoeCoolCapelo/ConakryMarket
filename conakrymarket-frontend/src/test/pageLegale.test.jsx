import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import api from '../services/api';
import PageLegale from '../pages/PageLegale';
import { decouperTexte } from '../components/TexteLegal';

vi.mock('../services/api', () => ({ default: { get: vi.fn() } }));

describe('pages légales', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('affiche le titre et le texte mis en forme : intertitres, paragraphes, listes', async () => {
    api.get.mockResolvedValue({ data: {
      titre: 'Conditions générales',
      texte: '## Objet\nPremière ligne\nsuite du paragraphe.\n\nAutre paragraphe.\n- un\n- deux\n## Paiement\nDirect.',
    } });
    render(<PageLegale page="conditions" />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Conditions générales' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Objet', 'Paiement']);
    expect(screen.getByText('Première ligne suite du paragraphe.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['un', 'deux']);
    expect(api.get).toHaveBeenCalledWith('/public/pages/conditions');
    expect(document.title).toBe('Conditions générales — ConakryMarket');
  });

  it('le HTML saisi est affiché comme du texte, jamais interprété', async () => {
    api.get.mockResolvedValue({ data: { titre: 'Confidentialité', texte: '<img src=x onerror="alert(1)"> <b>gras</b>' } });
    const { container } = render(<PageLegale page="confidentialite" />);
    expect(await screen.findByText('<img src=x onerror="alert(1)"> <b>gras</b>')).toBeInTheDocument();
    expect(container.querySelector('img, b')).toBeNull();
  });

  it('erreur de chargement : un message clair', async () => {
    api.get.mockRejectedValue(new Error('réseau'));
    render(<PageLegale page="conditions" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger cette page');
  });

  it('decouperTexte : lignes vides multiples et retours Windows ignorés', () => {
    expect(decouperTexte('## A\r\n\r\n\r\nB\r\n- c')).toEqual([
      { type: 'titre', texte: 'A' }, { type: 'paragraphe', lignes: ['B'] }, { type: 'liste', items: ['c'] },
    ]);
  });
});
