import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, within, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ColisAnime, {
  CHAPITRES, KRAFT, LEGENDES_COLIS, NUIT, decalageHorizontal, fondScene, opaciteBoutonFinal, opaciteMarque, opaciteTitre,
} from '../components/accueil/ColisAnime';
import { webglDisponible } from '../utils/webgl';

// WebGL : absent par défaut (comme jsdom) ; chaque test peut le simuler.
vi.mock('../utils/webgl', () => ({ webglDisponible: vi.fn(() => false) }));

// Scène 3D factice : un canvas et la trace des propriétés reçues.
const recus = vi.hoisted(() => ({ props: null }));
vi.mock('../components/accueil/Scene3DColis', () => ({
  default: (props) => {
    recus.props = props;
    return <canvas data-testid="canvas-colis" aria-hidden="true" />;
  },
}));

// jsdom n'a pas IntersectionObserver ni ResizeObserver (framer-motion, useScroll).
class Observateur {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const simulerMouvementReduit = (reduit) => vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
  matches: reduit, addEventListener: vi.fn(), removeEventListener: vi.fn(),
}));

// Par défaut sans la scène d'emballage : ces tests couvrent la 3D et le dessin ; l'emballage a ses propres tests.
const monter = (props = {}) => render(<MemoryRouter><ColisAnime emballage={false} {...props} /></MemoryRouter>);

beforeEach(() => {
  webglDisponible.mockClear();
  webglDisponible.mockReturnValue(false);
  recus.props = null;
  vi.stubGlobal('IntersectionObserver', Observateur);
  vi.stubGlobal('ResizeObserver', Observateur);
});

afterEach(() => vi.unstubAllGlobals());

describe('ColisAnime', () => {
  it('affiche le titre, la phrase et les deux boutons dès l\'arrivée', () => {
    simulerMouvementReduit(false); monter();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Créez votre boutique en ligne en 5 minutes');
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })[0]).toHaveAttribute('href', '/inscription');
    expect(screen.getByRole('link', { name: /Comment ça marche/ })).toHaveAttribute('href', '#comment-ca-marche');
  });

  it('mode animé : scène collée et une seule copie de chaque légende', () => {
    simulerMouvementReduit(false); monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
    for (const l of LEGENDES_COLIS) expect(screen.getAllByText(l)).toHaveLength(1);
    const dessin = screen.getByTestId('colis-dessine');
    expect(within(dessin).getByText('ConakryMarket')).toBeInTheDocument();
    expect(within(dessin).getByText('Livré à Conakry')).toBeInTheDocument();
  });

  it('mouvement réduit : pas de scène collée, légendes en liste', () => {
    simulerMouvementReduit(true); monter();
    expect(screen.queryByTestId('scene-colis')).toBeNull();
    const items = within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(LEGENDES_COLIS);
    expect(screen.getByText('ConakryMarket')).toBeInTheDocument();
  });

  it('sans matchMedia : mode animé sans erreur', () => {
    vi.stubGlobal('matchMedia', undefined); monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
  });

  it('les illustrations sont masquées aux lecteurs d\'écran', () => {
    simulerMouvementReduit(false); monter();
    const svgs = document.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('le changement de préférence système bascule le mode', () => {
    let rappel;
    const requete = {
      matches: false,
      addEventListener: vi.fn((_, h) => { rappel = h; }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(requete));
    monter();
    expect(screen.getByTestId('scene-colis')).toBeInTheDocument();
    act(() => { requete.matches = true; rappel({ matches: true }); });
    expect(screen.queryByTestId('scene-colis')).toBeNull();
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  it('à l\'arrivée, le bouton final est caché (hors tabulation) et le bouton du hero visible', () => {
    simulerMouvementReduit(false); monter();
    const [hero, final] = [...document.querySelectorAll('a[href="/inscription"]')];
    expect(final.parentElement.style.visibility).toBe('hidden');
    expect(hero.closest('[style*="visibility: hidden"]')).toBeNull();
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ })).toHaveLength(1);
  });

  it('sans WebGL : version dessinée, pas de canvas', () => {
    simulerMouvementReduit(false); monter();
    expect(screen.getByTestId('colis-dessine').querySelectorAll('svg').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('canvas-colis')).toBeNull();
  });

  it('avec WebGL : la version dessinée sert de secours puis laisse place à la 3D', async () => {
    webglDisponible.mockReturnValue(true);
    simulerMouvementReduit(false); monter();
    // Pendant le chargement du module 3D : la version dessinée.
    expect(screen.getByTestId('colis-dessine')).toBeInTheDocument();
    expect(await screen.findByTestId('canvas-colis')).toBeInTheDocument();
    expect(screen.queryByTestId('colis-dessine')).toBeNull();
    for (const l of LEGENDES_COLIS) expect(screen.getAllByText(l)).toHaveLength(1);
    // La scène reçoit la progression et les éléments DOM des trois légendes.
    expect(typeof recus.props.progression.on).toBe('function');
    expect(recus.props.legendesRefs.current.map((el) => el.textContent)).toEqual(LEGENDES_COLIS);
  });

  it('avec WebGL mais mouvement réduit : ni canvas ni scène collée', () => {
    webglDisponible.mockReturnValue(true);
    simulerMouvementReduit(true); monter();
    expect(screen.queryByTestId('canvas-colis')).toBeNull();
    expect(screen.queryByTestId('scene-colis')).toBeNull();
    expect(webglDisponible).not.toHaveBeenCalled();
  });

  it('avec une vidéo fournie : la vidéo remplace la 3D et le dessin, légendes et boutons restent', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    webglDisponible.mockReturnValue(true);
    simulerMouvementReduit(false); monter({ video: { src: '/accueil/colis.mp4', poster: '/accueil/colis.jpg' } });
    expect(screen.getByTestId('colis-video')).toBeInTheDocument();
    expect(screen.queryByTestId('canvas-colis')).toBeNull();
    expect(screen.queryByTestId('colis-dessine')).toBeNull();
    for (const l of LEGENDES_COLIS) expect(screen.getAllByText(l)).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: /Créer ma boutique/ }).length).toBeGreaterThan(0);
  });

  it('vidéo introuvable : retour au dessin (sans WebGL)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    simulerMouvementReduit(false); monter({ video: { src: '/absente.mp4' } });
    expect(await screen.findByTestId('colis-dessine')).toBeInTheDocument();
    expect(screen.queryByTestId('colis-video')).toBeNull();
  });

  it('mouvement réduit : pas de vidéo, même fournie', () => {
    vi.stubGlobal('fetch', vi.fn());
    simulerMouvementReduit(true); monter({ video: { src: '/accueil/colis.mp4' } });
    expect(screen.queryByTestId('colis-video')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('avec emballage : la scène GSAP remplace la 3D, sans canvas ni légendes flottantes', () => {
    webglDisponible.mockReturnValue(true);
    simulerMouvementReduit(false); monter({ emballage: true });
    const scene = screen.getByTestId('scene-emballage');
    expect(scene.querySelectorAll('[data-produit]')).toHaveLength(8);
    expect(screen.queryByTestId('canvas-colis')).toBeNull();
    for (const l of LEGENDES_COLIS) expect(screen.queryByText(l)).toBeNull();
  });

  it('avec emballage et mouvement réduit : boîte fermée immobile, sans scène animée', () => {
    simulerMouvementReduit(true); monter({ emballage: true });
    expect(screen.queryByTestId('scene-emballage')).toBeNull();
    expect(screen.getByTestId('colis-anime').querySelector('svg')).not.toBeNull();
  });

  it('le bouton final atteint une opacité de 1 en fin de course', () => {
    expect(opaciteBoutonFinal(1)).toBe(1);
    expect(opaciteBoutonFinal(0.97)).toBe(1);
    expect(opaciteBoutonFinal(0.85)).toBe(0);
    expect(opaciteBoutonFinal(0)).toBe(0);
  });

  it('les deux chapitres sont de vrais titres, une seule fois chacun, masqués hors de leur moment', () => {
    simulerMouvementReduit(false); monter();
    // Hors de leur moment, ils sont en visibility: hidden (nom accessible vide) : on compare le texte.
    const titres = screen.getAllByRole('heading', { level: 2, hidden: true });
    expect(titres.map((t) => t.textContent)).toEqual(CHAPITRES.map((c) => c.titre.join(' ')));
    for (const t of titres) expect(t.parentElement.style.visibility).toBe('hidden');
  });

  it('fond : nuit au hero, kraft pendant l\'éclaté et la mise en carton, nuit pour la marque finale', () => {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const lire = (c) => (c.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map((n) => Math.round(Number(n)));
    expect(lire(fondScene(0))).toEqual(rgb(NUIT));
    expect(lire(fondScene(0.3))).toEqual(rgb(KRAFT));
    expect(lire(fondScene(0.6))).toEqual(rgb(KRAFT));
    expect(lire(fondScene(1))).toEqual(rgb(NUIT));
  });

  it('chapitres et marque géante ne se chevauchent pas, et la marque est pleine en fin de course', () => {
    const [c1, c2] = CHAPITRES;
    expect(c1.fenetre[3]).toBeLessThanOrEqual(c2.fenetre[0]);
    expect(c2.fenetre[3]).toBeLessThanOrEqual(0.8);
    expect(opaciteMarque(0.75)).toBe(0);
    expect(opaciteMarque(1)).toBe(1);
  });

  it('grand écran : le colis est à droite des titres puis revient au centre', () => {
    expect(decalageHorizontal(0)).toBeGreaterThan(0);
    expect(decalageHorizontal(0.3)).toBeGreaterThan(0);
    expect(decalageHorizontal(1)).toBe(0);
  });

  it("le titre a disparu avant que les produits ne s'écartent (0,15)", () => {
    expect(opaciteTitre(0)).toBe(1);
    expect(opaciteTitre(0.15)).toBe(0);
  });
});

describe('placerDansZone (téléphone)', () => {
  it('la boîte tient exactement dans la zone libre, sans dépasser', async () => {
    const { placerDansZone } = await import('../components/accueil/ColisAnime');
    const hauteur = 640; const cote = 338;
    for (const [zone, boite] of [[[350, 630], [0.01, 0.995]], [[86, 430], [0.01, 0.995]], [[225, 465], [0.47, 0.995]]]) {
      const { echelle, decalage } = placerDansZone({ hauteur, cote, zone, boite });
      const y = (f) => hauteur / 2 + echelle * (f - 0.5) * cote + decalage;
      expect(y(boite[0])).toBeGreaterThanOrEqual(zone[0] - 0.5);
      expect(y(boite[1])).toBeLessThanOrEqual(zone[1] + 0.5);
      expect(echelle).toBeLessThanOrEqual(1);
    }
  });
});
