import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import DiaporamaAccueil, { DUREE_PHOTO_MS, DELAI_REPRISE_MS } from '../components/vitrine/DiaporamaAccueil';

// jsdom n'a pas PointerEvent : sans lui, fireEvent.pointerDown perd clientX.
if (!window.PointerEvent) window.PointerEvent = class extends MouseEvent {};

const PHOTOS = ['https://x.test/a.jpg', 'https://x.test/b.jpg', 'https://x.test/c.jpg'];

const monter = (photos = PHOTOS) => render(
  <DiaporamaAccueil photos={photos}><h1>Titre</h1><a href="/produits">Voir</a></DiaporamaAccueil>,
);
const photoVisible = () => screen.getByRole('button', { current: true }).getAttribute('aria-label');
const section = () => screen.getByRole('heading', { name: 'Titre' }).closest('section');
const avancer = (ms) => act(() => { vi.advanceTimersByTime(ms); });

describe('DiaporamaAccueil', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('défile tout seul et revient à la première photo après la dernière', () => {
    monter();
    expect(photoVisible()).toBe('Photo 1 sur 3');
    avancer(DUREE_PHOTO_MS);
    expect(photoVisible()).toBe('Photo 2 sur 3');
    avancer(DUREE_PHOTO_MS);
    avancer(DUREE_PHOTO_MS);
    expect(photoVisible()).toBe('Photo 1 sur 3');
  });

  it('un doigt posé arrête le défilement ; il reprend quelques secondes après qu’on l’a relâché', () => {
    monter();
    fireEvent.pointerDown(section(), { clientX: 100 });
    avancer(DUREE_PHOTO_MS * 3);
    expect(photoVisible()).toBe('Photo 1 sur 3');
    fireEvent.pointerUp(section(), { clientX: 100 });
    avancer(DELAI_REPRISE_MS - 1);
    expect(section()).toHaveAttribute('data-en-pause', 'oui');
    avancer(1);
    expect(section()).toHaveAttribute('data-en-pause', 'non');
    avancer(DUREE_PHOTO_MS);
    expect(photoVisible()).toBe('Photo 2 sur 3');
  });

  it('glisser vers la gauche montre la photo suivante, vers la droite la précédente', () => {
    monter();
    fireEvent.pointerDown(section(), { clientX: 300 });
    fireEvent.pointerUp(section(), { clientX: 200 });
    expect(photoVisible()).toBe('Photo 2 sur 3');
    fireEvent.pointerDown(section(), { clientX: 200 });
    fireEvent.pointerUp(section(), { clientX: 300 });
    expect(photoVisible()).toBe('Photo 1 sur 3');
    fireEvent.pointerDown(section(), { clientX: 200 });
    fireEvent.pointerUp(section(), { clientX: 300 });
    expect(photoVisible()).toBe('Photo 3 sur 3');
  });

  it('un point choisit sa photo puis le défilement reprend après le délai', () => {
    monter();
    fireEvent.click(screen.getByRole('button', { name: 'Photo 3 sur 3' }));
    expect(photoVisible()).toBe('Photo 3 sur 3');
    avancer(DELAI_REPRISE_MS);
    avancer(DUREE_PHOTO_MS);
    expect(photoVisible()).toBe('Photo 1 sur 3');
  });

  it('toucher le bouton du texte ne met pas le défilement en pause', () => {
    monter();
    fireEvent.pointerDown(screen.getByRole('link', { name: 'Voir' }), { clientX: 10 });
    expect(section()).toHaveAttribute('data-en-pause', 'non');
  });

  it('une seule photo : ni points, ni défilement', () => {
    monter([PHOTOS[0]]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    avancer(DUREE_PHOTO_MS * 2);
    expect(section().querySelectorAll('img')).toHaveLength(1);
  });

  it('écran large et en largeur : photo entière sur fond flou ; écran en hauteur (téléphone, tablette debout) : elle remplit', () => {
    monter([PHOTOS[0]]);
    const img = section().querySelector('img');
    expect(img.className).toContain('object-cover');
    expect(img.className).toContain('ecran-large:object-contain');
    expect(img.className).not.toContain('md:object-contain');
    const fond = screen.getByTestId('fond-flou');
    expect(fond.className).toContain('hidden ecran-large:block');
    expect(fond.style.backgroundImage).toContain('a.jpg');
  });
});
