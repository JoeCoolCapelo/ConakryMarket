import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { motionValue } from 'framer-motion';
import ColisVideo from '../components/accueil/ColisVideo';

// Fausse durée et faux sauts : jsdom ne décode pas les vidéos.
const fixerDuree = (video, duree) => Object.defineProperty(video, 'duration', { configurable: true, value: duree });

// Images d'animation en attente, jouées à la demande (comme le navigateur à l'image suivante).
const file = [];
const imageSuivante = () => file.splice(0).forEach((f) => f());

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob(['x'])) }));
  URL.createObjectURL = vi.fn(() => 'blob:colis');
  URL.revokeObjectURL = vi.fn();
  file.length = 0;
  vi.stubGlobal('requestAnimationFrame', (f) => file.push(f));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => vi.unstubAllGlobals());

describe('ColisVideo', () => {
  it('charge la vidéo entière puis la lit depuis une URL blob:, muette et masquée aux lecteurs d\'écran', async () => {
    render(<ColisVideo progression={motionValue(0)} src="/accueil/colis.mp4" poster="/accueil/colis.jpg" />);
    const video = screen.getByTestId('colis-video');
    expect(fetch).toHaveBeenCalledWith('/accueil/colis.mp4');
    await waitFor(() => expect(video.getAttribute('src')).toBe('blob:colis'));
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('aria-hidden', 'true');
    expect(video).toHaveAttribute('poster', '/accueil/colis.jpg');
  });

  it('le défilement choisit l\'instant de la vidéo (sans jamais atteindre la toute dernière image)', async () => {
    const p = motionValue(0);
    render(<ColisVideo progression={p} src="/v.mp4" />);
    const video = screen.getByTestId('colis-video');
    fixerDuree(video, 10.05);
    act(() => { p.set(0.5); });
    imageSuivante();
    expect(video.currentTime).toBeCloseTo(5, 5);
    act(() => { p.set(1); });
    imageSuivante();
    expect(video.currentTime).toBeCloseTo(10, 5);
    act(() => { p.set(0); });
    imageSuivante();
    expect(video.currentTime).toBe(0);
  });

  it('sans durée connue, ne touche pas à la vidéo', () => {
    const p = motionValue(0);
    render(<ColisVideo progression={p} src="/v.mp4" />);
    const video = screen.getByTestId('colis-video');
    fixerDuree(video, NaN);
    act(() => { p.set(0.5); });
    imageSuivante();
    expect(video.currentTime).toBe(0);
  });

  it('vidéo introuvable : prévient le parent', async () => {
    fetch.mockResolvedValue({ ok: false, status: 404 });
    const surEchec = vi.fn();
    render(<ColisVideo progression={motionValue(0)} src="/absente.mp4" surEchec={surEchec} />);
    await waitFor(() => expect(surEchec).toHaveBeenCalled());
  });

  it('libère l\'URL blob: au démontage', async () => {
    const { unmount } = render(<ColisVideo progression={motionValue(0)} src="/v.mp4" />);
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:colis');
  });
});
