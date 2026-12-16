import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Prix from '../components/vitrine/Prix';

describe('<Prix>', () => {
  it('avec réduction : prix réduit, prix normal barré et badge ; prix_barre ignoré', () => {
    render(<Prix prix={150000} prixEffectif={120000} reduction={{ pourcentage: 20, titre: 'Soldes' }} prixBarre={200000} taille="fiche" />);
    expect(screen.getByText('120 000 GNF')).toBeInTheDocument();
    expect(screen.getByText('150 000 GNF').className).toContain('line-through');
    expect(screen.getByText('-20 %')).toBeInTheDocument();
    expect(screen.queryByText('200 000 GNF')).not.toBeInTheDocument();
  });

  it('sans réduction : prix seul, ou avec prix_barre barré', () => {
    const { rerender } = render(<Prix prix={150000} prixEffectif={150000} reduction={null} />);
    expect(screen.getByText('150 000 GNF').className).not.toContain('line-through');
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    rerender(<Prix prix={150000} reduction={null} prixBarre={200000} />);
    expect(screen.getByText('200 000 GNF').className).toContain('line-through');
  });
});
