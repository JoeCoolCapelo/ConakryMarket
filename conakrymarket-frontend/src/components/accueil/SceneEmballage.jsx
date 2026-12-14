import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Sweat, TShirt, Baskets, Casquette, Smartphone, Casque, Montre, Ecouteurs } from './ProduitsEmballage';


// Scène d'emballage de l'accueil, pilotée par GSAP + ScrollTrigger (scrub : tout est réversible au défilement).
// La boîte bordeaux est le personnage principal : fermée au départ, elle s'ouvre, reçoit d'abord les articles de
// mode puis le high-tech, se referme (couvercle, ruban, nœud), et sa marque dorée s'illumine.
//
// Chronologie, en fraction du défilement de la section (même découpage que le reste de ColisAnime) :
//   0–0,13 boîte fermée (hero) · 0,13–0,2 ouverture · 0,2–0,45 mode · 0,47–0,69 high-tech
//   0,7–0,8 fermeture · 0,8–1 finition et composition de marque.
//
// Repères : la scène est un carré de 400 × 400 unités (le viewBox des calques SVG). Les positions des produits
// sont données en fraction de ce carré ; « depart » hors du carré = hors champ.

const BORD_OUVERTURE = 165; // les produits posés ont le haut à cette hauteur : dans l'ouverture, sous le couvercle.

export const PRODUITS_EMBALLAGE = [
  // Mode
  { cle: 'sweat', Dessin: Sweat, taille: 0.46, depart: [-1, -0.35], survol: [0.42, 0.14], x: 0.4, rotDepart: -38, rotPose: -6, debut: 0.2 },
  { cle: 'tshirt', Dessin: TShirt, taille: 0.44, depart: [2, -0.25], survol: [0.6, 0.15], x: 0.6, rotDepart: 34, rotPose: 7, debut: 0.26 },
  { cle: 'baskets', Dessin: Baskets, taille: 0.42, depart: [-1, 1.05], survol: [0.38, 0.2], x: 0.36, rotDepart: -24, rotPose: -8, debut: 0.32 },
  { cle: 'casquette', Dessin: Casquette, taille: 0.36, depart: [2, 0.95], survol: [0.62, 0.18], x: 0.64, rotDepart: 40, rotPose: 12, debut: 0.38 },
  // High-tech
  { cle: 'smartphone', Dessin: Smartphone, taille: 0.34, depart: [0.5, -1.1], survol: [0.5, 0.1], x: 0.5, rotDepart: -14, rotPose: 0, debut: 0.47 },
  { cle: 'casque', Dessin: Casque, taille: 0.38, depart: [-1.05, 0.25], survol: [0.38, 0.16], x: 0.34, rotDepart: -30, rotPose: -8, debut: 0.52 },
  { cle: 'montre', Dessin: Montre, taille: 0.3, depart: [2.05, 0.3], survol: [0.62, 0.18], x: 0.66, rotDepart: 28, rotPose: 10, debut: 0.57 },
  { cle: 'ecouteurs', Dessin: Ecouteurs, taille: 0.3, depart: [1.6, -0.8], survol: [0.52, 0.17], x: 0.52, rotDepart: 22, rotPose: -4, debut: 0.61 },
];

export const DUREE_APPROCHE = 0.05; // entrée dans le champ jusqu'au survol de l'ouverture
export const DUREE_DEPOSE = 0.03; // descente dans la boîte

// Hauteur (fraction du carré) du centre d'un produit posé : son haut affleure dans l'ouverture.
export const centrePose = (taille) => (BORD_OUVERTURE + (taille * 400) / 2) / 400;

/* ------------------------------------------------------------------ */
/* Boîte en calques : intérieur (derrière les produits), face, couvercle */
/* ------------------------------------------------------------------ */

const VIEWBOX = '0 0 400 400';
const FACE = 'M40 195 H360 V346 Q360 362 344 362 H56 Q40 362 40 346 Z';

function Interieur() {
  return (
    <svg viewBox={VIEWBOX} className="absolute inset-0 w-full h-full" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="se-ombre" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="se-fond" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2A0309" />
          <stop offset="1" stopColor="#4E0915" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="370" rx="190" ry="20" fill="url(#se-ombre)" />
      <path d="M60 150 H340 L360 195 V240 H40 V195 Z" fill="url(#se-fond)" />
      <path d="M60 150 L40 195 V240 L60 230 Z M340 150 L360 195 V240 L340 230 Z" fill="#6E0F1F" />
      <path d="M60 150 H340" stroke="#C9A45C" strokeWidth="2" opacity="0.7" />
    </svg>
  );
}

function Face({ refReflet }) {
  return (
    <svg viewBox={VIEWBOX} className="absolute inset-0 w-full h-full" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="se-face" x1="0" x2="0.35" y1="0" y2="1">
          <stop offset="0" stopColor="#9B2335" />
          <stop offset="0.6" stopColor="#6E0F1F" />
          <stop offset="1" stopColor="#4A0814" />
        </linearGradient>
        <linearGradient id="se-or" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#F3DFA2" />
          <stop offset="0.5" stopColor="#C9A45C" />
          <stop offset="1" stopColor="#8C6A2C" />
        </linearGradient>
        <linearGradient id="se-reflet" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="se-clip-face"><path d={FACE} /></clipPath>
      </defs>
      <path d={FACE} fill="url(#se-face)" />
      {/* satin : larges reflets doux */}
      <path d="M40 195 H150 L90 362 H56 Q40 362 40 346 Z" fill="#fff" opacity="0.06" />
      <path d="M40 195 H360" stroke="url(#se-or)" strokeWidth="3" />
      {/* ruban vertical (posé à la fermeture) */}
      <rect data-ruban-face x="186" y="195" width="28" height="167" fill="url(#se-or)" />
      {/* marque */}
      <g data-logo>
        <text x="200" y="300" textAnchor="middle" fontFamily="Anton, Impact, 'Arial Narrow', sans-serif" fontSize="40" letterSpacing="0.5" fill="url(#se-or)" stroke="#4A0814" strokeWidth="6" paintOrder="stroke">
          Conakry<tspan fontFamily="Arial, sans-serif" fontSize="30" dx="2" dy="-3">★</tspan><tspan dx="2" dy="3">Market</tspan>
        </text>
      </g>
      {/* reflet de lumière qui balaie la face */}
      <g clipPath="url(#se-clip-face)">
        <rect ref={refReflet} x="-160" y="180" width="120" height="200" fill="url(#se-reflet)" transform="skewX(-18)" />
      </g>
    </svg>
  );
}

function Couvercle() {
  return (
    <svg viewBox={VIEWBOX} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="se-couvercle" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#B02D43" />
          <stop offset="1" stopColor="#7A1426" />
        </linearGradient>
        <linearGradient id="se-bande" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7A1426" />
          <stop offset="1" stopColor="#560A18" />
        </linearGradient>
      </defs>
      <path d="M54 138 H346 L370 186 H30 Z" fill="url(#se-couvercle)" />
      <path d="M30 186 H370 V218 Q370 224 364 224 H36 Q30 224 30 218 Z" fill="url(#se-bande)" />
      <path d="M30 224 H370" stroke="#C9A45C" strokeWidth="2.5" />
      <path d="M54 138 H346" stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
      {/* ruban et nœud (posés à la fermeture) */}
      <g data-ruban-couvercle>
        <path d="M188 138 H212 L214 186 V224 H186 V186 Z" fill="#C9A45C" />
      </g>
      <g data-noeud style={{ transformOrigin: '200px 140px' }}>
        <path d="M200 140 C160 96 120 118 150 142 C166 154 186 148 200 140 Z" fill="#D9B970" stroke="#8C6A2C" strokeWidth="1.5" />
        <path d="M200 140 C240 96 280 118 250 142 C234 154 214 148 200 140 Z" fill="#D9B970" stroke="#8C6A2C" strokeWidth="1.5" />
        <path d="M196 144 L176 182 L186 180 L200 150 Z M204 144 L224 182 L214 180 L200 150 Z" fill="#C9A45C" />
        <ellipse cx="200" cy="141" rx="11" ry="9" fill="#C9A45C" stroke="#8C6A2C" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

/** Boîte fermée, immobile : version mouvement réduit. */
export function EmballageFerme({ className = '' }) {
  return (
    <div aria-hidden="true" className={`relative aspect-square ${className}`}>
      <Interieur />
      <Face refReflet={null} />
      <Couvercle />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scène animée                                                        */
/* ------------------------------------------------------------------ */

/**
 * - declencheur : ref de la section épinglée (ScrollTrigger suit son défilement, de son haut à son bas).
 */
export default function SceneEmballage({ declencheur }) {
  const refEntree = useRef(null);
  const refScene = useRef(null);
  const refBoite = useRef(null);
  const refCouvercle = useRef(null);
  const refFace = useRef(null);
  const refReflet = useRef(null);
  const refLueur = useRef(null);
  const refsProduits = useRef([]);

  // useEffect (et non useLayoutEffect) : la ref de la section parente n'est attachée qu'après les effets de mise en page des enfants.
  useEffect(() => {
    const section = declencheur?.current;
    const scene = refScene.current;
    // ScrollTrigger a besoin de matchMedia (présent dans tous les navigateurs actuels) : sans lui, la boîte reste
    // fermée et immobile plutôt que de faire planter la page.
    if (!section || !scene || typeof window.matchMedia !== 'function') return undefined;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // Apparition à l'ouverture de la page (indépendante du défilement, sur un calque à part).
      gsap.from(refEntree.current, { autoAlpha: 0, y: 40, rotationY: -24, transformPerspective: 1000, duration: 1.4, ease: 'power3.out' });

      const W = () => scene.offsetWidth; // la scène est carrée : W sert aussi de hauteur
      const couvercle = refCouvercle.current;
      const face = refFace.current;
      const ruban = [couvercle.querySelector('[data-ruban-couvercle]'), face.querySelector('[data-ruban-face]')];
      const noeud = couvercle.querySelector('[data-noeud]');
      const logo = face.querySelector('[data-logo]');
      const boite = [refBoite.current, face]; // intérieur et face se tassent ensemble

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
      });
      // Durée totale = 1 : les positions de la chronologie sont des fractions du défilement.
      tl.set({}, {}, 1);

      // Hero : légère rotation 3D de présentation, reflet qui souligne la matière.
      tl.fromTo(scene, { rotationY: -14, rotationX: 4, transformPerspective: 1000 }, { rotationY: 0, rotationX: 0, duration: 0.13 }, 0);
      tl.fromTo(refReflet.current, { attr: { x: -160 } }, { attr: { x: 460 }, duration: 0.1, ease: 'power1.inOut' }, 0.02);

      // Ouverture : le nœud et le ruban se défont, le couvercle se soulève et sort par le haut à droite.
      tl.to(noeud, { scale: 0, autoAlpha: 0, rotation: -25, duration: 0.03 }, 0.13);
      tl.to(ruban, { autoAlpha: 0, duration: 0.03 }, 0.13);
      tl.to(couvercle, { y: () => -0.18 * W(), rotation: -4, duration: 0.03, ease: 'power2.out' }, 0.15);
      tl.to(couvercle, { x: () => 1.1 * W(), y: () => -1.15 * W(), rotation: 22, duration: 0.04, ease: 'power2.in' }, 0.18);

      // Produits : chacun entre depuis son bord, plane au-dessus de l'ouverture, puis descend dans la boîte.
      PRODUITS_EMBALLAGE.forEach((p, i) => {
        const el = refsProduits.current[i];
        if (!el) return;
        const cote = () => p.taille * W();
        const versX = (fx) => () => fx * W() - cote() / 2;
        const versY = (fy) => () => fy * W() - cote() / 2;
        gsap.set(el, { width: () => cote(), x: versX(p.depart[0]), y: versY(p.depart[1]), rotation: p.rotDepart, scale: 1.18, autoAlpha: 0 });
        tl.to(el, { autoAlpha: 1, duration: 0.005 }, p.debut);
        tl.to(el, { x: versX(p.survol[0]), y: versY(p.survol[1]), rotation: p.rotPose * 0.5, scale: 1, duration: DUREE_APPROCHE, ease: 'power2.out' }, p.debut);
        const depose = p.debut + DUREE_APPROCHE;
        tl.to(el, { x: versX(p.x), y: versY(centrePose(p.taille)), rotation: p.rotPose, scale: 0.94, duration: DUREE_DEPOSE, ease: 'power2.in' }, depose);
        // La boîte accuse l'arrivée : léger tassement, et la lueur de l'ouverture s'avive.
        const arrivee = depose + DUREE_DEPOSE;
        tl.to(boite, { scaleY: 0.965, scaleX: 1.012, duration: 0.006, ease: 'power1.out' }, arrivee - 0.004);
        tl.to(boite, { scaleY: 1, scaleX: 1, duration: 0.012, ease: 'back.out(3)' }, arrivee + 0.002);
        tl.fromTo(refLueur.current, { autoAlpha: 0.35 }, { autoAlpha: 0.9, duration: 0.006, immediateRender: false }, arrivee - 0.004);
        tl.to(refLueur.current, { autoAlpha: 0.35, duration: 0.015 }, arrivee + 0.002);
      });

      // Fermeture : le couvercle revient par le même chemin et se pose ; ruban, puis nœud.
      tl.to(couvercle, { x: 0, y: () => -0.22 * W(), rotation: -3, duration: 0.045, ease: 'power2.out' }, 0.7);
      tl.to(couvercle, { y: 0, rotation: 0, duration: 0.02, ease: 'power2.in' }, 0.745);
      tl.to(boite, { scaleY: 0.97, scaleX: 1.01, duration: 0.006 }, 0.762);
      tl.to(boite, { scaleY: 1, scaleX: 1, duration: 0.014, ease: 'back.out(3)' }, 0.768);
      tl.to(ruban, { autoAlpha: 1, duration: 0.02 }, 0.77);
      tl.fromTo(noeud, { scale: 0, autoAlpha: 0, rotation: 25 }, { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.03, ease: 'back.out(2)', immediateRender: false }, 0.785);

      // Finition : la marque dorée s'affirme, la boîte pivote légèrement, la lumière balaie le résultat.
      tl.fromTo(logo, { autoAlpha: 0.55 }, { autoAlpha: 1, duration: 0.03, immediateRender: false }, 0.8);
      tl.to(scene, { rotationY: 9, duration: 0.05, ease: 'power1.inOut' }, 0.8);
      tl.to(scene, { rotationY: 0, duration: 0.06, ease: 'power1.inOut' }, 0.85);
      tl.fromTo(refReflet.current, { attr: { x: -160 } }, { attr: { x: 460 }, duration: 0.08, ease: 'power1.inOut', immediateRender: false }, 0.84);
      tl.to(refLueur.current, { autoAlpha: 1, scale: 1.25, duration: 0.08 }, 0.82);
    }, refEntree);

    return () => ctx.revert();
  }, [declencheur]);

  return (
    <div ref={refEntree} data-testid="scene-emballage" className="absolute inset-0">
      <div
        ref={refScene}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[44%] aspect-square w-[min(86vw,30rem,52svh)] [transform-style:preserve-3d]"
      >
        {/* Lueur dorée sous l'ouverture : cadre la boîte comme une lumière de studio. */}
        <div ref={refLueur} aria-hidden="true" className="absolute left-[5%] right-[5%] top-[18%] h-[50%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(201,164,92,0.55),rgba(201,164,92,0))] opacity-40" />
        <div ref={refBoite} className="absolute inset-0 [transform-origin:50%_92%]">
          <Interieur />
        </div>
        {PRODUITS_EMBALLAGE.map(({ cle, Dessin }, i) => (
          <div key={cle} ref={(el) => { refsProduits.current[i] = el; }} data-produit={cle} className="absolute left-0 top-0 invisible will-change-transform">
            <div className="[filter:drop-shadow(0_14px_18px_rgba(0,0,0,0.35))]"><Dessin /></div>
          </div>
        ))}
        <div ref={refFace} className="absolute inset-0 pointer-events-none [transform-origin:50%_92%]">
          <Face refReflet={refReflet} />
        </div>
        <div ref={refCouvercle} className="absolute inset-0 pointer-events-none will-change-transform">
          <Couvercle />
        </div>
      </div>
    </div>
  );
}
