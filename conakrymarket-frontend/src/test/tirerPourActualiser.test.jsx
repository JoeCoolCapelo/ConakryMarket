import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import TirerPourActualiser from '../components/TirerPourActualiser';

// Geste : doigt posé à y=100, glissé jusqu'à y=100+dy, relâché.
const tirer = (cible, dy, { relacher = true } = {}) => {
  fireEvent.touchStart(cible, { touches: [{ clientX: 50, clientY: 100 }] });
  fireEvent.touchMove(cible, { touches: [{ clientX: 50, clientY: 100 + dy }] });
  if (relacher) fireEvent.touchEnd(cible, { changedTouches: [{ clientX: 50, clientY: 100 + dy }] });
};

describe('tirer vers le bas pour actualiser (appli installée)', () => {
  let actualiser;
  beforeEach(() => {
    actualiser = vi.fn();
    window.scrollY = 0;
    document.body.innerHTML = '';
  });

  it('en haut de page : tirer loin puis relâcher actualise, avec le message affiché', () => {
    render(<TirerPourActualiser actif onActualiser={actualiser} />);
    tirer(document.body, 250, { relacher: false });
    expect(screen.getByText('Relâchez pour actualiser')).toBeInTheDocument();
    fireEvent.touchEnd(document.body, { changedTouches: [{ clientX: 50, clientY: 350 }] });
    expect(actualiser).toHaveBeenCalledTimes(1);
  });

  it('tirer un peu seulement : rien', () => {
    render(<TirerPourActualiser actif onActualiser={actualiser} />);
    tirer(document.body, 60);
    expect(actualiser).not.toHaveBeenCalled();
    expect(screen.queryByText('Relâchez pour actualiser')).not.toBeInTheDocument();
  });

  it('page défilée : rien', () => {
    window.scrollY = 300;
    render(<TirerPourActualiser actif onActualiser={actualiser} />);
    tirer(document.body, 250);
    expect(actualiser).not.toHaveBeenCalled();
  });

  it('dans une fenêtre ouverte (role=dialog) ou une zone défilée : rien', () => {
    const { container } = render(
      <div>
        <div role="dialog"><p>panier</p></div>
        <div data-testid="zone" style={{ overflowY: 'auto' }}><p>liste</p></div>
        <TirerPourActualiser actif onActualiser={actualiser} />
      </div>,
    );
    tirer(screen.getByText('panier'), 250);
    const zone = container.querySelector('[data-testid="zone"]');
    Object.defineProperty(zone, 'scrollTop', { value: 40, configurable: true });
    tirer(screen.getByText('liste'), 250);
    expect(actualiser).not.toHaveBeenCalled();
  });

  it('champ de saisie actif (clavier ouvert) : rien', () => {
    render(<div><input aria-label="nom" /><TirerPourActualiser actif onActualiser={actualiser} /></div>);
    act(() => screen.getByLabelText('nom').focus());
    tirer(document.body, 250);
    expect(actualiser).not.toHaveBeenCalled();
  });

  it('geste surtout horizontal : rien', () => {
    render(<TirerPourActualiser actif onActualiser={actualiser} />);
    fireEvent.touchStart(document.body, { touches: [{ clientX: 50, clientY: 100 }] });
    fireEvent.touchMove(document.body, { touches: [{ clientX: 400, clientY: 300 }] });
    fireEvent.touchEnd(document.body, { changedTouches: [{ clientX: 400, clientY: 300 }] });
    expect(actualiser).not.toHaveBeenCalled();
  });

  it('hors appli installée : inactif', () => {
    render(<TirerPourActualiser actif={false} onActualiser={actualiser} />);
    tirer(document.body, 250);
    expect(actualiser).not.toHaveBeenCalled();
  });
});
