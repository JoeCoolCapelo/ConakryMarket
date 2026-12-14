import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Scène d'emballage de l'accueil, pilotée par GSAP + ScrollTrigger (scrub : tout est réversible au défilement).
// La boîte (photo fournie, découpée en calques : couvercle, plateau, parois avant) est ouverte au départ. Les
// articles de la tenue (photos fournies, détourées) entrent un à un ; le pantalon et la veste se plient avant
// d'être rangés à plat au fond. Puis le couvercle se rabat et « Conakry Market » apparaît sur le dessus.
//
// Chronologie, en fraction du défilement de la section (même découpage que le reste de ColisAnime) :
//   0–0,2 boîte ouverte (hero) · 0,2–0,45 mode · 0,47–0,69 accessoires · 0,7–0,78 fermeture · 0,78–1 finition.
//
// Repères : tout est exprimé dans les pixels de la photo de la boîte (carré de 736 × 736), puis mis à l'échelle
// de la scène (k = largeur de la scène / 736).

const DOSSIER = '/accueil/emballage/';
export const TAILLE = 736;

// Coins du haut du plateau (photo) : A et B sur la charnière, C devant, D à gauche.
const A = [244, 353];
const B = [600, 469];
const C = [413, 625];
const D = [44, 479];
// Direction du couvercle debout (de la charnière vers son bord) et de la profondeur du plateau (de A vers D).
const V_COUVERCLE = [60, -357];
const V_DESSUS = [-192, 142];

// Pose à plat au fond : base (direction de la charnière, direction de la profondeur), décomposée pour GSAP
// en rotation + inclinaison + échelle (calcul : voir le test).
export const POSE_A_PLAT = { rotation: 18.05, skewX: -35.47, rapportY: 0.8144 };

// Articles, dans l'ordre d'entrée. l × h : taille du fichier ; e : échelle en vol (dans les pixels de la boîte) ;
// pose : centre au fond de la boîte ; plie : le bas du vêtement se replie sur le haut avant le rangement.
export const PRODUITS_EMBALLAGE = [
  // Mode
  { cle: 'pantalon', l: 312, h: 935, e: 0.5, plie: true, depart: [-320, 180], survol: [300, 190], pose: [292, 505], rotDepart: -30, rotPose: 4, echellePose: 0.78, debut: 0.2 },
  { cle: 'veste', l: 324, h: 582, e: 0.5, plie: true, depart: [1060, 140], survol: [430, 210], pose: [425, 520], rotDepart: 30, rotPose: -3, echellePose: 0.8, debut: 0.26 },
  { cle: 'escarpins', l: 406, h: 337, e: 0.45, depart: [-320, 720], survol: [330, 250], pose: [320, 548], rotDepart: -25, rotPose: 8, echellePose: 0.85, debut: 0.32 },
  { cle: 'sac', l: 216, h: 133, e: 0.55, depart: [1060, 760], survol: [460, 260], pose: [462, 540], rotDepart: 25, rotPose: -6, echellePose: 0.9, debut: 0.38 },
  // Accessoires
  { cle: 'parfum', l: 99, h: 155, e: 0.55, depart: [390, -320], survol: [390, 250], pose: [395, 565], rotDepart: -10, rotPose: 0, echellePose: 1, debut: 0.47 },
  { cle: 'lunettes', l: 177, h: 73, e: 0.55, depart: [-300, 300], survol: [300, 270], pose: [268, 565], rotDepart: -35, rotPose: 6, echellePose: 1, debut: 0.52 },
  { cle: 'boucles', l: 114, h: 94, e: 0.55, depart: [1050, 360], survol: [480, 280], pose: [505, 565], rotDepart: 30, rotPose: -10, echellePose: 1, debut: 0.57 },
  { cle: 'bracelet', l: 142, h: 49, e: 0.6, depart: [900, -260], survol: [360, 290], pose: [345, 592], rotDepart: 20, rotPose: 4, echellePose: 1, debut: 0.61 },
];

export const DUREE_APPROCHE = 0.05; // entrée dans le champ jusqu'au survol de l'ouverture
export const DUREE_DEPOSE = 0.03; // descente au fond

/**
 * Transformation affine qui laisse fixe le point `o` et la droite de direction `u` (la charnière), et envoie le
 * vecteur `v` sur `w`. Rend [a, b, c, d, e, f] au sens de matrix() en CSS et en SVG.
 */
export function pivoter(o, u, v, w) {
  const det = u[0] * v[1] - u[1] * v[0];
  // M = [u w] · [u v]⁻¹
  const inv = [v[1] / det, -v[0] / det, -u[1] / det, u[0] / det]; // [[i0 i1],[i2 i3]]
  const a = u[0] * inv[0] + w[0] * inv[2];
  const c = u[0] * inv[1] + w[0] * inv[3];
  const b = u[1] * inv[0] + w[1] * inv[2];
  const d = u[1] * inv[1] + w[1] * inv[3];
  const e = o[0] - (a * o[0] + c * o[1]);
  const f = o[1] - (b * o[0] + d * o[1]);
  return [a, b, c, d, e, f];
}

/**
 * Bord libre du couvercle quand il a tourné de `t` × 90° autour de la charnière (t = 0 : debout ; t = 1 : fermé
 * à plat). Vu de loin, une rotation se projette en arc d'ellipse : cos·(debout) + sin·(à plat).
 */
export function bordCouvercle(t) {
  const a = (t * Math.PI) / 2;
  return [Math.cos(a) * V_COUVERCLE[0] + Math.sin(a) * V_DESSUS[0], Math.cos(a) * V_COUVERCLE[1] + Math.sin(a) * V_DESSUS[1]];
}

const CHARNIERE = [B[0] - A[0], B[1] - A[1]];

// Dessus de la boîte fermée (quadrilatère A B C D, légèrement élargi pour couvrir les rebords) et son texte.
const DESSUS = [[244, 348], [606, 466], [416, 630], [39, 478]];
const CENTRE_DESSUS = [(A[0] + B[0] + C[0] + D[0]) / 4, (A[1] + B[1] + C[1] + D[1]) / 4];
const norme = (w) => { const n = Math.hypot(w[0], w[1]); return [w[0] / n, w[1] / n]; };
const U = norme(CHARNIERE);
const VT = norme(V_DESSUS);
// Repère du texte : x le long de la charnière, y vers l'avant de la boîte.
const MATRICE_TEXTE = `matrix(${U[0]} ${U[1]} ${VT[0]} ${VT[1]} ${CENTRE_DESSUS[0]} ${CENTRE_DESSUS[1]})`;

// Rabats du couvercle : rabat avant (le long du bord libre) et oreille du côté droit (le seul côté visible).
// Ils sont perpendiculaires au couvercle ; leur hauteur est une fraction de sa longueur.
const HAUTEUR_RABAT = 0.2;
const plus = (...vs) => vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
const fois = (k, v) => [k * v[0], k * v[1]];
const pt = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

/** Rabat avant et oreille quand le couvercle a tourné de `t` × 90° (formes SVG en coordonnées de la boîte). */
export function rebordsCouvercle(t) {
  const a = (t * Math.PI) / 2;
  const w = bordCouvercle(t);
  // Normale au couvercle, vers l'intérieur de la boîte : elle tourne avec lui, un quart de tour en avance.
  const n = fois(HAUTEUR_RABAT, [Math.cos(a) * V_DESSUS[0] - Math.sin(a) * V_COUVERCLE[0], Math.cos(a) * V_DESSUS[1] - Math.sin(a) * V_COUVERCLE[1]]);
  const aw = plus(A, w); const bw = plus(B, w);
  const rabat = [aw, bw, plus(bw, n), plus(aw, n)].map(pt).join(' ');
  // Oreille : collée au côté droit, pleine hauteur vers l'avant, arrondie vers la charnière.
  const p1 = plus(B, fois(0.06, w)); const p2 = bw; const p3 = plus(bw, n); const p4 = plus(B, fois(0.3, w), n);
  const coin = plus(B, fois(0.1, w), fois(0.9, n));
  const oreille = `M${pt(p1)} L${pt(p2)} L${pt(p3)} L${pt(p4)} Q${pt(coin)} ${pt(p1)} Z`;
  return { rabat, oreille };
}
const REBORDS_FERMES = rebordsCouvercle(1);

function Dessus({ refGroupe, refPlateau, refRabat, refOreille, refTexte, cache = false }) {
  return (
    <svg viewBox={`0 0 ${TAILLE} ${TAILLE}`} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="se-dessus" x1="0.2" x2="0.8" y1="0" y2="1">
          <stop offset="0" stopColor="#F4F4F1" />
          <stop offset="1" stopColor="#DCDDD9" />
        </linearGradient>
      </defs>
      <g ref={refGroupe} style={cache ? { visibility: 'hidden' } : undefined}>
        <path ref={refOreille} d={REBORDS_FERMES.oreille} fill="#E6E7E3" stroke="#C3C4BF" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon ref={refRabat} points={REBORDS_FERMES.rabat} fill="#EDEEEA" stroke="#C3C4BF" strokeWidth="1.5" strokeLinejoin="round" />
        <g ref={refPlateau}>
        <polygon points={DESSUS.map((p) => p.join(',')).join(' ')} fill="url(#se-dessus)" stroke="#C9CAC5" strokeWidth="1.5" strokeLinejoin="round" />
        <g ref={refTexte} transform={MATRICE_TEXTE}>
          <text x="0" y="0" textAnchor="middle" dominantBaseline="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="44" fill="#5A1A1F" letterSpacing="1">
            Conakry Market
          </text>
        </g>
        </g>
      </g>
    </svg>
  );
}

function Calque({ src, className = '' }) {
  return <img src={src} alt="" decoding="async" draggable="false" className={`absolute inset-0 w-full h-full select-none ${className}`} />;
}

/** Boîte fermée, immobile : version mouvement réduit. */
export function EmballageFerme({ className = '' }) {
  return (
    <div aria-hidden="true" className={`relative aspect-square ${className}`}>
      <Calque src={`${DOSSIER}plateau.webp`} />
      <Calque src={`${DOSSIER}parois.webp`} />
      <Dessus />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scène animée                                                        */
/* ------------------------------------------------------------------ */

const CLASSE_ARTICLE = 'absolute left-0 top-0 invisible will-change-transform [filter:drop-shadow(0_10px_14px_rgba(0,0,0,0.28))]';

function Article({ produit, refArticle }) {
  const src = `${DOSSIER}${produit.cle}.webp`;
  if (!produit.plie) {
    return (
      <div ref={refArticle} data-produit={produit.cle} className={CLASSE_ARTICLE}>
        <img src={src} alt="" decoding="async" draggable="false" className="block w-full h-full select-none" />
      </div>
    );
  }
  // Vêtement plié : deux moitiés de la même photo ; la moitié basse pivote autour de la pliure et vient
  // se rabattre sur la moitié haute.
  return (
    <div ref={refArticle} data-produit={produit.cle} className={CLASSE_ARTICLE}>
      <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden">
        <img src={src} alt="" decoding="async" draggable="false" className="absolute left-0 top-0 w-full h-[200%] max-w-none select-none" />
      </div>
      <div data-pli className="absolute inset-x-0 top-1/2 h-1/2 overflow-hidden [transform-origin:50%_0%]">
        <img src={src} alt="" decoding="async" draggable="false" className="absolute left-0 bottom-0 w-full h-[200%] max-w-none select-none" />
      </div>
    </div>
  );
}

/**
 * - declencheur : ref de la section épinglée (ScrollTrigger suit son défilement, de son haut à son bas).
 */
export default function SceneEmballage({ declencheur }) {
  const refEntree = useRef(null);
  const refScene = useRef(null);
  const refCouvercle = useRef(null);
  const refBoite = useRef(null);
  const refDessus = useRef(null);
  const refPlateau = useRef(null);
  const refRabat = useRef(null);
  const refOreille = useRef(null);
  const refTexte = useRef(null);
  const refLueur = useRef(null);
  const refsProduits = useRef([]);

  // useEffect (et non useLayoutEffect) : la ref de la section parente n'est attachée qu'après les effets de mise en page des enfants.
  useEffect(() => {
    const section = declencheur?.current;
    const scene = refScene.current;
    // ScrollTrigger a besoin de matchMedia (présent dans tous les navigateurs actuels) : sans lui, la boîte reste
    // ouverte et immobile plutôt que de faire planter la page.
    if (!section || !scene || typeof window.matchMedia !== 'function') return undefined;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // Apparition à l'ouverture de la page (indépendante du défilement, sur un calque à part).
      gsap.from(refEntree.current, { autoAlpha: 0, y: 40, duration: 1.2, ease: 'power3.out' });

      const k = () => scene.offsetWidth / TAILLE;
      const couvercle = refCouvercle.current;
      const dessus = refDessus.current;
      const texte = refTexte.current;
      const boite = refBoite.current;

      // Couvercle : il tourne autour de la charnière (son bord décrit un arc). Tant qu'on voit son intérieur, on
      // montre la photo du couvercle ; une fois passé la verticale de l'œil, c'est sa face extérieure (le dessus).
      const etat = { angle: 0 };
      const appliquer = () => {
        const w = bordCouvercle(etat.angle);
        const interieur = CHARNIERE[0] * w[1] - CHARNIERE[1] * w[0] < 0;
        const m = pivoter(A, CHARNIERE, V_COUVERCLE, w);
        const kk = k();
        couvercle.style.transform = `matrix(${m[0]}, ${m[1]}, ${m[2]}, ${m[3]}, ${m[4] * kk}, ${m[5] * kk})`;
        couvercle.style.visibility = interieur ? 'visible' : 'hidden';
        const t = pivoter(A, CHARNIERE, V_DESSUS, w);
        refPlateau.current.setAttribute('transform', `matrix(${t.join(' ')})`);
        const r = rebordsCouvercle(etat.angle);
        refRabat.current.setAttribute('points', r.rabat);
        refOreille.current.setAttribute('d', r.oreille);
        dessus.style.visibility = interieur ? 'hidden' : 'visible';
      };
      appliquer();
      gsap.set(texte, { autoAlpha: 0 });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
          onRefresh: appliquer,
        },
      });
      // Durée totale = 1 : les positions de la chronologie sont des fractions du défilement.
      tl.set({}, {}, 1);

      // Hero : légère rotation de présentation.
      tl.fromTo(scene, { rotationY: -12, transformPerspective: 1200 }, { rotationY: 0, duration: 0.15 }, 0);

      PRODUITS_EMBALLAGE.forEach((p, i) => {
        const el = refsProduits.current[i];
        if (!el) return;
        const px = (v) => () => v * k();
        gsap.set(el, {
          width: () => p.l * k(), height: () => p.h * k(),
          // plié : on centre la moitié haute, celle qui reste visible
          xPercent: -50, yPercent: p.plie ? -25 : -50, transformOrigin: p.plie ? '50% 25%' : '50% 50%', skewType: 'simple',
          x: px(p.depart[0]), y: px(p.depart[1]), rotation: p.rotDepart, scale: p.e * 1.15, autoAlpha: 0,
        });
        tl.to(el, { autoAlpha: 1, duration: 0.004 }, p.debut);
        tl.to(el, { x: px(p.survol[0]), y: px(p.survol[1]), rotation: p.rotPose * 0.5, scale: p.e, duration: DUREE_APPROCHE, ease: 'power2.out' }, p.debut);
        if (p.plie) {
          const pli = el.querySelector('[data-pli]');
          tl.fromTo(pli, { rotationX: 0, transformPerspective: 900, filter: 'brightness(1)' },
            { rotationX: -180, filter: 'brightness(0.72)', duration: 0.03, ease: 'power2.inOut' }, p.debut + 0.016);
        }
        // Rangement : l'article se couche à plat au fond (même perspective que la boîte) et descend.
        const depose = p.debut + DUREE_APPROCHE;
        const s = p.e * p.echellePose;
        tl.to(el, {
          x: px(p.pose[0]), y: px(p.pose[1]),
          rotation: POSE_A_PLAT.rotation + p.rotPose, skewX: POSE_A_PLAT.skewX,
          scaleX: s, scaleY: s * POSE_A_PLAT.rapportY,
          duration: DUREE_DEPOSE, ease: 'power2.in',
        }, depose);
        // La boîte accuse l'arrivée : léger tassement.
        const arrivee = depose + DUREE_DEPOSE;
        tl.to(boite, { scaleY: 0.985, duration: 0.005, ease: 'power1.out' }, arrivee - 0.003);
        tl.to(boite, { scaleY: 1, duration: 0.012, ease: 'back.out(3)' }, arrivee + 0.002);
      });

      // Fermeture : le couvercle passe devant les articles et pivote autour de la charnière jusqu'à se poser à plat.
      tl.set(couvercle, { zIndex: 40 }, 0.7);
      tl.to(etat, { angle: 1, duration: 0.08, ease: 'power1.in', onUpdate: appliquer }, 0.7);
      tl.to(boite, { scaleY: 0.98, duration: 0.005 }, 0.778);
      tl.to(boite, { scaleY: 1, duration: 0.014, ease: 'back.out(3)' }, 0.783);
      // « Conakry Market » s'inscrit sur le dessus.
      tl.fromTo(texte, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.03, immediateRender: false }, 0.79);
      // Finition : légère rotation et lumière.
      tl.to(scene, { rotationY: 8, duration: 0.05, ease: 'power1.inOut' }, 0.8);
      tl.to(scene, { rotationY: 0, duration: 0.06, ease: 'power1.inOut' }, 0.85);
      tl.to(refLueur.current, { autoAlpha: 1, scale: 1.2, duration: 0.08 }, 0.8);
    }, refEntree);

    return () => ctx.revert();
  }, [declencheur]);

  return (
    <div ref={refEntree} data-testid="scene-emballage" className="absolute inset-0">
      <div
        ref={refScene}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 aspect-square w-[min(94vw,36rem,62svh)]"
      >
        {/* Lumière douce derrière la boîte, et ombre au sol. */}
        <div ref={refLueur} aria-hidden="true" className="absolute left-[8%] right-[8%] top-[20%] h-[70%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(201,164,92,0.35),rgba(201,164,92,0))] opacity-60" />
        <div aria-hidden="true" className="absolute left-[10%] right-[14%] top-[78%] h-[16%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(0,0,0,0.35),rgba(0,0,0,0))]" />
        <div ref={refBoite} className="absolute inset-0 [transform-origin:50%_85%]">
          <div ref={refCouvercle} className="absolute inset-0 z-0 [transform-origin:0_0]">
            <Calque src={`${DOSSIER}couvercle.webp`} />
          </div>
          <Calque src={`${DOSSIER}plateau.webp`} className="z-10" />
          <div className="absolute inset-0 z-20">
            {PRODUITS_EMBALLAGE.map((p, i) => (
              <Article key={p.cle} produit={p} refArticle={(el) => { refsProduits.current[i] = el; }} />
            ))}
          </div>
          <Calque src={`${DOSSIER}parois.webp`} className="z-30 pointer-events-none" />
          <div className="absolute inset-0 z-50 pointer-events-none">
            {/* Caché tant que la boîte est ouverte (la chronologie l'affiche à la fermeture). */}
            <Dessus refGroupe={refDessus} refPlateau={refPlateau} refRabat={refRabat} refOreille={refOreille} refTexte={refTexte} cache />
          </div>
        </div>
      </div>
    </div>
  );
}
