import React, { useEffect, useRef } from 'react';
import { creerSceneColis } from '../../three/sceneColis';
import { etatColis } from '../../three/etatColis';

// Chargé à la demande (React.lazy) par ColisAnime : ce module et Three.js forment un chunk à part.

// Demi-hauteur de chaque produit (unités monde, échelle 1), pour poser sa légende juste en dessous.
// Ordre de positionsEcran() et de etatColis().produits : pagnes, téléphone, riz.
const DEMI_HAUTEUR = [0.27, 0.58, 0.62];
const ECART_SOUS_PRODUIT = 10; // px

// Les légendes ne sont visibles que pendant l'éclaté (voir ColisAnime) : inutile de les placer ailleurs.
const FENETRE_LEGENDES = [0.18, 0.47];

const borner = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Place des boîtes (légendes) sous leurs ancres sans débordement ni chevauchement.
 * - ancres : [{ x, y }] — x = centre voulu, y = haut voulu (px, repère de l'écran) ;
 * - tailles : [{ l, h }] — largeur et hauteur mesurées de chaque légende.
 * Chaque boîte est centrée sur son ancre puis ramenée dans l'écran (marge) ; en cas de chevauchement,
 * la plus basse descend sous l'autre (les légendes restent sous leur produit).
 * Renvoie [{ x, y }] : coin haut gauche de chaque boîte, dans l'ordre des ancres.
 */
export function placerLegendes({ ancres, tailles, largeur, hauteur, marge = 8, ecart = 6 }) {
  const boites = ancres.map((a, i) => {
    const { l, h } = tailles[i];
    return {
      i,
      l,
      h,
      x: borner(a.x - l / 2, marge, Math.max(marge, largeur - marge - l)),
      y: borner(a.y, marge, Math.max(marge, hauteur - marge - h)),
    };
  });
  const seTouchent = (a, b) => a.x < b.x + b.l + ecart && b.x < a.x + a.l + ecart
    && a.y < b.y + b.h + ecart && b.y < a.y + a.h + ecart;

  const placees = [];
  for (const b of [...boites].sort((a, c) => a.y - c.y || a.i - c.i)) {
    let gene = placees.find((p) => seTouchent(p, b));
    while (gene) {
      b.y = gene.y + gene.h + ecart;
      gene = placees.find((p) => seTouchent(p, b));
    }
    placees.push(b);
  }
  return boites.map(({ x, y }) => ({ x, y }));
}

const STYLES_LEGENDE = ['position', 'left', 'top', 'transform', 'willChange'];

/**
 * Scène 3D du colis, plein écran dans la scène collée.
 * - progression : MotionValue (0 → 1) du défilement ;
 * - legendesRefs : ref contenant les trois éléments DOM des légendes (une seule copie, rendue par ColisAnime) ;
 * - surEchec : appelé si la scène ne peut pas être créée (ColisAnime revient alors à la version dessinée).
 * Aucun état React : tout passe par la scène Three et par style.transform des légendes.
 */
export default function Scene3DColis({ progression, legendesRefs, surEchec }) {
  const refCanvas = useRef(null);
  const refSurEchec = useRef(surEchec);
  refSurEchec.current = surEchec;

  useEffect(() => {
    const canvas = refCanvas.current;
    let scene;
    try {
      scene = creerSceneColis(canvas);
    } catch {
      refSurEchec.current?.();
      return undefined;
    }

    // Contexte perdu (téléphone qui libère la mémoire d'un onglet en arrière-plan) : on ne le restaure pas,
    // on revient à la version dessinée pour la session.
    const surPerte = () => refSurEchec.current?.();
    canvas.addEventListener('webglcontextlost', surPerte);

    const legendes = () => (legendesRefs?.current ?? []).filter(Boolean);
    let tailles = [];
    let visible = true;
    let actif = true;

    const mesurer = () => {
      tailles = legendes().map((el) => ({ l: el.offsetWidth, h: el.offsetHeight }));
    };

    const placer = (p) => {
      const els = legendes();
      if (els.length === 0 || p < FENETRE_LEGENDES[0] || p > FENETRE_LEGENDES[1]) return;
      const ecran = scene.positionsEcran();
      const { produits } = etatColis(p);
      // Échelle écran (px par unité monde) près des produits : écart à l'écran entre les deux produits
      // latéraux rapporté à leur écart dans la scène.
      const [g, , d] = produits;
      const ecartMonde = Math.hypot(d.x - g.x, d.z - g.z);
      const ecartEcran = Math.hypot(ecran[2].x - ecran[0].x, ecran[2].y - ecran[0].y);
      const pxParUnite = ecartMonde > 0.01 ? ecartEcran / ecartMonde : 0;
      const ancres = ecran.map((pt, i) => ({
        x: pt.x,
        y: pt.y + pxParUnite * DEMI_HAUTEUR[i] * produits[i].echelle + ECART_SOUS_PRODUIT,
      }));
      const boites = placerLegendes({
        ancres: ancres.slice(0, els.length),
        tailles: els.map((_, i) => tailles[i] ?? { l: 0, h: 0 }),
        largeur: canvas.clientWidth || window.innerWidth,
        hauteur: canvas.clientHeight || window.innerHeight,
      });
      els.forEach((el, i) => {
        el.style.transform = `translate3d(${Math.round(boites[i].x)}px, ${Math.round(boites[i].y)}px, 0)`;
      });
    };

    const rendre = (p) => {
      if (!actif || !visible) return;
      scene.maj(p);
      placer(p);
    };

    // Les légendes quittent la mise en page de la version dessinée : positionnées par la scène.
    for (const el of legendes()) {
      Object.assign(el.style, { position: 'absolute', left: '0px', top: '0px', willChange: 'transform' });
    }
    mesurer();
    rendre(progression.get());

    const desabonner = progression.on('change', rendre);

    const observateurTaille = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
        if (!actif) return;
        scene.redimensionner(canvas.clientWidth, canvas.clientHeight);
        mesurer();
        placer(progression.get());
      })
      : null;
    observateurTaille?.observe(canvas);

    // Hors de l'écran (section dépassée), on cesse de dessiner ; au retour, on rattrape la position.
    const observateurVisibilite = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entrees) => {
        const entree = entrees[entrees.length - 1];
        if (!entree) return;
        visible = entree.isIntersecting;
        if (visible) rendre(progression.get());
      })
      : null;
    observateurVisibilite?.observe(canvas);

    return () => {
      actif = false;
      canvas.removeEventListener('webglcontextlost', surPerte);
      desabonner();
      observateurTaille?.disconnect();
      observateurVisibilite?.disconnect();
      scene.detruire();
      for (const el of legendes()) for (const cle of STYLES_LEGENDE) el.style[cle] = '';
    };
  }, [progression, legendesRefs]);

  return (
    <canvas
      ref={refCanvas}
      aria-hidden="true"
      data-testid="canvas-colis"
      className="absolute inset-0 w-full h-full block"
    />
  );
}
