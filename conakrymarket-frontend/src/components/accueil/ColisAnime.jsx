import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { motion, transform, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import useMouvementReduit from '../../hooks/useMouvementReduit';
import { webglDisponible } from '../../utils/webgl';
import ColisVideo from './ColisVideo';
import { VIDEO_COLIS } from './videoColis';
import SceneEmballage, { EmballageFerme } from './SceneEmballage';

export const LEGENDES_COLIS = [
  'Votre catalogue en ligne',
  'Commandes sur WhatsApp',
  'Paiement Orange Money ou à la livraison',
];

const TAGLINE = 'Un lien à partager, des commandes directement sur WhatsApp et le paiement par Orange Money. 14 jours d\'essai, sans engagement.';

const CLASSE_BOUTON_PRINCIPAL = 'inline-flex items-center gap-2 bg-primary text-white px-6 sm:px-8 py-2.5 sm:py-3 rounded-full font-bold text-sm sm:text-base shadow-[0_10px_40px_rgba(234,88,12,0.4)] hover:shadow-[0_15px_50px_rgba(234,88,12,0.6)] transition-shadow';
const CLASSE_BOUTON_SECONDAIRE = 'inline-flex items-center bg-white/10 text-white px-6 sm:px-8 py-2.5 sm:py-3 rounded-full font-bold text-sm sm:text-base border border-white/30 hover:bg-white/20 transition-colors';

/* ------------------------------------------------------------------ */
/* Produits (SVG décoratifs)                                           */
/* ------------------------------------------------------------------ */

function PagnesPlies() {
  // Pile de trois pagnes wax pliés (comme dans la scène 3D) : motifs distincts par couche.
  const couches = [
    { y: 112, fond: '#EA580C', rond: '#047857', centre: '#FBBF24' },
    { y: 84, fond: '#047857', rond: '#FBBF24', centre: '#7C2D12' },
    { y: 56, fond: '#FBBF24', rond: '#EA580C', centre: '#047857' },
  ];
  return (
    <svg viewBox="0 0 120 160" className="w-full h-auto block" aria-hidden="true" focusable="false">
      <defs>
        {couches.map((c, i) => (
          <pattern key={c.y} id={`cm-wax-${i}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill={c.fond} />
            <circle cx="10" cy="10" r="7" fill={c.rond} />
            <circle cx="10" cy="10" r="3.5" fill={c.centre} />
            <path d="M0 0l4 4M20 0l-4 4M0 20l4-4M20 20l-4-4" stroke="#FED7AA" strokeWidth="1.4" strokeLinecap="round" />
          </pattern>
        ))}
        <linearGradient id="cm-pagne-ombre" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      {couches.map((c, i) => (
        <g key={c.y}>
          <rect x="12" y={c.y} width="96" height="26" rx="5" fill={`url(#cm-wax-${i})`} stroke="#7C2D12" strokeWidth="1.5" />
          <rect x="12" y={c.y} width="96" height="26" rx="5" fill="url(#cm-pagne-ombre)" />
          <path d={`M16 ${c.y + 3.5} H104`} stroke="#FED7AA" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}

function Telephone() {
  return (
    <svg viewBox="0 0 120 160" className="w-full h-auto block" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cm-tel-corps" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#374151" />
          <stop offset="1" stopColor="#111827" />
        </linearGradient>
      </defs>
      <rect x="32" y="4" width="56" height="152" rx="13" fill="url(#cm-tel-corps)" stroke="#030712" strokeWidth="1.5" />
      <rect x="36" y="9" width="48" height="142" rx="9" fill="#ECE5DD" />
      <path d="M36 18 a9 9 0 0 1 9 -9 h30 a9 9 0 0 1 9 9 v14 h-48 z" fill="#047857" />
      <circle cx="46" cy="22" r="4.5" fill="#D1FAE5" />
      <rect x="54" y="18" width="22" height="3" rx="1.5" fill="#D1FAE5" />
      <rect x="54" y="24" width="14" height="2.5" rx="1.25" fill="#A7F3D0" />
      <rect x="40" y="42" width="30" height="14" rx="5" fill="#fff" />
      <rect x="50" y="62" width="30" height="14" rx="5" fill="#D9FDD3" />
      <rect x="40" y="82" width="36" height="14" rx="5" fill="#fff" />
      <rect x="46" y="102" width="34" height="14" rx="5" fill="#D9FDD3" />
      <rect x="40" y="122" width="26" height="14" rx="5" fill="#fff" />
      <rect x="53" y="141" width="14" height="2.5" rx="1.25" fill="#9CA3AF" />
      <rect x="51" y="5.5" width="18" height="4" rx="2" fill="#030712" />
    </svg>
  );
}

function SacDeRiz() {
  return (
    <svg viewBox="0 0 120 160" className="w-full h-auto block" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cm-sac" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#D9BF8A" />
          <stop offset="0.5" stopColor="#F1E2B8" />
          <stop offset="1" stopColor="#CDB07A" />
        </linearGradient>
      </defs>
      <path d="M38 34 C30 20 36 8 44 6 L52 24 Z M82 34 C90 20 84 8 76 6 L68 24 Z" fill="#D9BF8A" stroke="#A8864D" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M36 34 Q60 26 84 34 C100 62 104 110 100 146 Q60 158 20 146 C16 110 20 62 36 34 Z" fill="url(#cm-sac)" stroke="#A8864D" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M38 36 Q60 44 82 36" fill="none" stroke="#7C5A2B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M44 40 L40 52 M60 43 L60 55 M76 40 L80 52" stroke="#A8864D" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="32" y="68" width="56" height="52" rx="5" fill="#fff" stroke="#047857" strokeWidth="2" />
      <rect x="32" y="68" width="56" height="12" rx="5" fill="#047857" />
      <rect x="32" y="75" width="56" height="5" fill="#047857" />
      <text x="60" y="78" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">RIZ</text>
      <g fill="#E5C77A" stroke="#B8923F" strokeWidth="0.8">
        <ellipse cx="46" cy="98" rx="3.6" ry="7" transform="rotate(-28 46 98)" />
        <ellipse cx="60" cy="96" rx="3.6" ry="7" />
        <ellipse cx="74" cy="98" rx="3.6" ry="7" transform="rotate(28 74 98)" />
      </g>
      <rect x="40" y="108" width="40" height="3" rx="1.5" fill="#D1D5DB" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Carton                                                              */
/* ------------------------------------------------------------------ */

// Valeurs d'un colis fermé et étiqueté (mode mouvement réduit).
const COLIS_FERME = {
  voletDos: 1, voletFace: -1, ruban: 1,
  etiquetteOpacite: 1, etiquetteY: 0, etiquetteEchelle: 1,
  tamponOpacite: 1, tamponEchelle: 1,
};

const VIEWBOX_CARTON = '0 -12 300 242';

// Intérieur du carton et rabat arrière : derrière les produits.
function CartonArriere({ v }) {
  return (
    <>
      <defs>
        <radialGradient id="cm-sol" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cm-interieur" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#5C3A1A" />
          <stop offset="1" stopColor="#8B5E34" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="222" rx="150" ry="11" fill="url(#cm-sol)" />
      <path d="M45 30 H255 L285 90 H15 Z" fill="url(#cm-interieur)" />
      <g transform="translate(0 30)">
        <motion.g style={{ scaleY: v.voletDos, originY: 0 }}>
          <path d="M45 0 H255 L272 34 H28 Z" fill="#DDB07A" stroke="#A87438" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M45 0 H255 L258 6 H42 Z" fill="#fff" opacity="0.18" />
        </motion.g>
      </g>
    </>
  );
}

// Face avant, rabat avant, adhésif, étiquette et tampon : devant les produits.
function CartonAvant({ v }) {
  return (
    <>
      <defs>
        <linearGradient id="cm-face" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#B98349" />
          <stop offset="0.5" stopColor="#CD9858" />
          <stop offset="1" stopColor="#B07A42" />
        </linearGradient>
      </defs>
      <rect x="15" y="90" width="270" height="130" rx="4" fill="url(#cm-face)" stroke="#8B5A26" strokeWidth="1.5" />
      <rect x="15" y="90" width="270" height="7" fill="#E3BB84" />
      <path d="M15 150 H285 M15 190 H285" stroke="#8B5A26" strokeOpacity="0.12" strokeWidth="1" />
      <rect x="15" y="213" width="270" height="7" rx="3" fill="#000" opacity="0.1" />
      <g transform="translate(0 90)">
        <motion.g style={{ scaleY: v.voletFace, originY: 0 }}>
          <path d="M15 0 H285 L275 34 H25 Z" fill="#C79553" stroke="#8B5A26" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M15 0 H285 L283 5 H17 Z" fill="#fff" opacity="0.2" />
        </motion.g>
      </g>
      <motion.rect x="136" y="30" width="28" height="106" fill="#E9C98F" fillOpacity="0.92" stroke="#B8923F" strokeWidth="0.8" style={{ scaleY: v.ruban, originY: 0 }} />
      <motion.g style={{ opacity: v.etiquetteOpacite, y: v.etiquetteY, scale: v.etiquetteEchelle }}>
        <rect x="30" y="118" width="96" height="52" rx="4" fill="#fff" stroke="#D1D5DB" strokeWidth="1" />
        <rect x="30" y="118" width="96" height="7" rx="3" fill="#EA580C" />
        <text x="78" y="145" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#111827" fontFamily="Arial, sans-serif" textLength="84" lengthAdjust="spacingAndGlyphs">ConakryMarket</text>
        <g fill="#374151">
          <rect x="40" y="153" width="2" height="11" /><rect x="44" y="153" width="1" height="11" /><rect x="47" y="153" width="3" height="11" />
          <rect x="52" y="153" width="1" height="11" /><rect x="55" y="153" width="2" height="11" /><rect x="59" y="153" width="3" height="11" />
          <rect x="64" y="153" width="1" height="11" /><rect x="67" y="153" width="2" height="11" /><rect x="71" y="153" width="1" height="11" />
          <rect x="74" y="153" width="3" height="11" /><rect x="79" y="153" width="2" height="11" /><rect x="83" y="153" width="1" height="11" />
          <rect x="86" y="153" width="3" height="11" /><rect x="91" y="153" width="1" height="11" /><rect x="94" y="153" width="2" height="11" />
          <rect x="98" y="153" width="3" height="11" /><rect x="103" y="153" width="1" height="11" /><rect x="106" y="153" width="2" height="11" />
          <rect x="110" y="153" width="3" height="11" /><rect x="115" y="153" width="1" height="11" />
        </g>
      </motion.g>
      <motion.g style={{ opacity: v.tamponOpacite, scale: v.tamponEchelle, rotate: -9 }}>
        {/* Tampon : 88 × 34, centré en (226, 171) ; même tourné de 9° et agrandi à 1,25 en arrivant,
            il reste à plus de 10 unités du bord droit de la face (x = 285). */}
        <rect x="182" y="154" width="88" height="34" rx="6" fill="none" stroke="#065F46" strokeWidth="2.5" />
        <rect x="186.5" y="158.5" width="79" height="25" rx="3.5" fill="none" stroke="#065F46" strokeWidth="1" />
        <text x="226" y="175" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065F46" fontFamily="Arial, sans-serif" textLength="70" lengthAdjust="spacingAndGlyphs">Livré à Conakry</text>
      </motion.g>
    </>
  );
}

// Colis complet en une seule pièce (version mouvement réduit).
function ColisFerme({ className = '' }) {
  return (
    <svg viewBox={VIEWBOX_CARTON} className={className} aria-hidden="true" focusable="false">
      <CartonArriere v={COLIS_FERME} />
      <CartonAvant v={COLIS_FERME} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Correspondances défilement → valeurs                                */
/* ------------------------------------------------------------------ */

// Toutes les correspondances passent par des fonctions (useTransform(p, fn)) et non par des plages
// (useTransform(p, [entrées], [sorties])). Avec une plage, framer-motion 12 confie l'opacité au
// navigateur (animation WAAPI sur une ViewTimeline) : les images clés ne couvrent alors que la plage
// donnée et le navigateur complète 0 % et 100 % avec l'opacité de départ écrite dans le style. Pour le
// bouton final ([0,9 ; 0,97] → [0 ; 1]), l'opacité retombait ainsi de 1 à 0 entre 0,97 et 1 : invisible
// en fin de course (V4). Une fonction est calculée en JavaScript, sur toute la course.

// Bloc titre : visible à l'arrivée, effacé avant que les produits ne s'écartent (éclaté dès 0,15).
const FIN_TITRE = 0.13;
export const opaciteTitre = transform([0, 0.06, FIN_TITRE], [1, 1, 0]);
const decalageTitre = transform([0, 0.06, FIN_TITRE], [0, 0, -60]);

// Bouton final : apparaît quand le colis est fermé et atteint 1 en fin de course (p = 1 en bas de section).
export const opaciteBoutonFinal = transform([0.9, 0.97], [0, 1]);
const decalageBoutonFinal = transform([0.9, 0.97], [16, 0]);

// Fond de la scène, comme dans la vidéo de référence : sombre au hero, kraft pendant l'éclaté et la mise en
// carton, de nouveau sombre pour la fermeture et la grande composition de marque.
export const NUIT = '#170A0E';
export const KRAFT = '#F2EBE3';
export const fondScene = transform([0, 0.12, 0.2, 0.66, 0.76, 1], [NUIT, NUIT, KRAFT, KRAFT, NUIT, NUIT]);
// Part de « sombre » du fond (0 = kraft, 1 = nuit) : lueurs décoratives visibles seulement sur fond sombre.
const partSombre = transform([0, 0.12, 0.2, 0.66, 0.76, 1], [1, 1, 0, 0, 1, 1]);

// Chapitres (grands titres condensés, comme « The stack » dans la référence) : [apparition, disparition].
export const CHAPITRES = [
  { titre: ['La mode,', 'pièce par pièce.'], texte: 'Pantalon, veste, escarpins, sac : chaque article est plié et rangé avec soin.', fenetre: [0.17, 0.22, 0.4, 0.45] },
  { titre: ['Les accessoires,', 'emballés avec soin.'], texte: 'Vos clients commandent sur WhatsApp, vous préparez et vous livrez.', fenetre: [0.47, 0.52, 0.66, 0.7] },
];

// Grande composition de marque, une fois le colis fermé (logo géant derrière le colis, comme la face de la boîte).
export const opaciteMarque = transform([0.8, 0.9], [0, 1]);
const echelleMarque = transform([0.8, 0.95], [1.25, 1]);

// Légendes : pendant l'éclaté.
const opaciteLegende = transform([0.2, 0.28, 0.4, 0.45], [0, 1, 1, 0]);

// Arrivée : le colis est un peu plus bas et plus petit sous le titre, puis prend sa place quand le titre part.
const decalageArrivee = transform([0, FIN_TITRE], [17, 0]);
const echelleArrivee = transform([0, FIN_TITRE], [0.8, 1]);

/**
 * Téléphone : place la boîte dans l'espace laissé libre par les textes, quelle que soit la hauteur de l'écran.
 * La scène (carré de côté `cote`, centré dans une hauteur `hauteur`) est mise à l'échelle autour du centre de
 * l'écran puis décalée verticalement. `boite` : partie du carré occupée par la boîte, en fractions [haut, bas].
 * Rend { echelle, decalage } (px) pour que cette partie tienne dans la zone [haut, bas] de l'écran.
 */
export function placerDansZone({ hauteur, cote, zone: [haut, bas], boite: [f1, f2], echelleMax = 1 }) {
  const dispo = Math.max(bas - haut, 0);
  const echelle = Math.max(Math.min(echelleMax, dispo / ((f2 - f1) * cote)), 0.35);
  const centreBoite = hauteur / 2 + echelle * ((f1 + f2) / 2 - 0.5) * cote;
  return { echelle, decalage: (haut + bas) / 2 - centreBoite };
}

// Partie du carré de la scène occupée par la boîte ouverte (couvercle debout) et par la boîte fermée.
const BOITE_OUVERTE = [0.01, 0.995];
const BOITE_FERMEE = [0.47, 0.995];
// Hauteur de la barre de navigation une fois la page défilée (fixe, au-dessus de la scène), et marge.
const HAUTEUR_BARRE = 76;
const MARGE = 10;

// Grand écran : comme le produit de la référence, le colis se tient à droite des titres (en vw), puis revient au
// centre pour la composition de marque finale.
export const decalageHorizontal = transform([0, FIN_TITRE, 0.74, 0.84], [22, 16, 16, 0]);
// Tablette en portrait comprise : en dessous de 1024 px, la boîte se place sous les textes (placerDansZone).
const REQUETE_GRAND_ECRAN = '(min-width: 1024px)';

function useGrandEcran() {
  const [grand, setGrand] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && Boolean(window.matchMedia(REQUETE_GRAND_ECRAN)?.matches));
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(REQUETE_GRAND_ECRAN);
    if (!mq?.addEventListener) return undefined;
    const maj = (e) => setGrand(e.matches);
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);
  return grand;
}

/* ------------------------------------------------------------------ */
/* Version dessinée (secours : sans WebGL et pendant le chargement 3D) */
/* ------------------------------------------------------------------ */

// Taille du carton dessiné : grand et centré, borné par la hauteur pour que les produits éclatés tiennent.
// L'ensemble (produits au plus haut + carton) mesure ~1,7 × cette largeur.
const LARGEUR_CARTON = 'min(78vw, 26rem, 46svh)';

// Un produit : sa position (x, y) suit le défilement, son inclinaison et sa taille aussi.
// Bornes : arrivée, début de l'éclaté (0.15), fin de l'éclaté (0.45), début et fin de chute.
function Produit({ progres, cfg, children }) {
  const { x0, xEclate, yEclate, rot0, rotEclate, chute, index } = cfg;
  const bornes = [0, 0.15, 0.45, chute[0], chute[1]];
  const x = useTransform(progres, bornes, [`${x0}%`, `${x0}%`, `${xEclate}%`, `${xEclate}%`, '0%']);
  const y = useTransform(progres, bornes, ['0%', '0%', `${yEclate}%`, `${yEclate}%`, '80%']);
  const rotate = useTransform(progres, bornes, [rot0, rot0, rotEclate, rotEclate, 0]);
  const scale = useTransform(progres, bornes, [0.8, 0.8, 1, 1, 0.6]);

  return (
    <motion.div
      style={{ x, y, zIndex: 20 + index }}
      className="absolute inset-x-0 mx-auto bottom-[50%] w-[32%]"
    >
      <motion.div style={{ rotate, scale }}>{children}</motion.div>
    </motion.div>
  );
}

const PRODUITS = [
  { x0: -22, xEclate: -135, yEclate: -165, rot0: -12, rotEclate: -14, chute: [0.46, 0.6], Dessin: PagnesPlies },
  { x0: 0, xEclate: 0, yEclate: -205, rot0: 4, rotEclate: 8, chute: [0.52, 0.67], Dessin: Telephone },
  { x0: 22, xEclate: 135, yEclate: -165, rot0: 9, rotEclate: 12, chute: [0.6, 0.75], Dessin: SacDeRiz },
];

function SceneDessinee({ p }) {
  // Carton : rabats, adhésif, étiquette, tampon (éléments SVG : animés en JavaScript par framer-motion).
  const v = {
    voletDos: useTransform(p, [0.75, 0.84], [-1, 1]),
    voletFace: useTransform(p, [0.8, 0.88], [1, -1]),
    ruban: useTransform(p, [0.85, 0.9], [0, 1]),
    etiquetteOpacite: useTransform(p, [0.9, 0.94], [0, 1]),
    etiquetteY: useTransform(p, [0.9, 0.94], [-14, 0]),
    etiquetteEchelle: useTransform(p, [0.9, 0.94], [1.2, 1]),
    tamponOpacite: useTransform(p, [0.94, 0.97], [0, 1]),
    tamponEchelle: useTransform(p, [0.94, 0.97], [1.25, 1]),
  };

  return (
    <div
      data-testid="colis-dessine"
      style={{ width: LARGEUR_CARTON }}
      className="absolute left-1/2 top-1/2 -translate-x-1/2 translate-y-[6%] aspect-[300/242] [@media(max-height:480px)]:left-3/4"
    >
      <svg viewBox={VIEWBOX_CARTON} className="absolute inset-0 w-full h-full z-10" aria-hidden="true" focusable="false">
        <CartonArriere v={v} />
      </svg>
      {PRODUITS.map(({ Dessin, ...cfg }, index) => (
        <Produit key={Dessin.name} progres={p} cfg={{ ...cfg, index }}>
          <Dessin />
        </Produit>
      ))}
      <svg viewBox={VIEWBOX_CARTON} className="absolute inset-0 w-full h-full z-30" aria-hidden="true" focusable="false">
        <CartonAvant v={v} />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Version animée                                                      */
/* ------------------------------------------------------------------ */

const Scene3DColis = lazy(() => import('./Scene3DColis'));

// Si le module 3D ne se charge pas (réseau), on garde la version dessinée.
class RepliSurErreur extends Component {
  constructor(props) {
    super(props);
    this.state = { erreur: false };
  }

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  render() {
    return this.state.erreur ? this.props.repli : this.props.children;
  }
}

// Légende : une seule copie dans le DOM, en vrai texte. Version dessinée : en rangée sous les produits
// éclatés (une colonne par produit) ; en 3D, Scene3DColis la positionne près de son produit
// (position absolue + style.transform). Largeur bornée (42 vw) et retour à la ligne.
const Legende = React.forwardRef(function Legende({ p, children }, ref) {
  const opacity = useTransform(p, opaciteLegende);
  return (
    <motion.p
      ref={ref}
      style={{ opacity }}
      className="mx-auto w-max max-w-[min(100%,42vw,15rem)] text-center text-xs sm:text-sm font-semibold leading-snug text-white rounded-lg bg-gray-900/60 px-2 py-1 [text-shadow:0_1px_6px_rgba(0,0,0,0.6)]"
    >
      {children}
    </motion.p>
  );
});

// Titre de chapitre : texte réel (lisible par les lecteurs d'écran), masqué hors de sa fenêtre.
const Chapitre = React.forwardRef(function Chapitre({ p, chapitre }, ref) {
  const [a, b, c, d] = chapitre.fenetre;
  const opacity = useTransform(p, transform([a, b, c, d], [0, 1, 1, 0]));
  const x = useTransform(p, (v) => `${transform([a, b, c, d], [-40, 0, 0, -40])(v)}px`);
  const visibility = useTransform(p, (v) => (v > a && v < d ? 'visible' : 'hidden'));
  return (
    <motion.div
      ref={ref}
      style={{ opacity, x, visibility }}
      className="absolute z-30 left-0 bottom-0 px-5 pb-10 max-w-[34rem] md:pl-12 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:pl-20 pointer-events-none"
    >
      <h2 className="font-affiche text-[2.6rem] leading-[0.95] sm:text-6xl lg:text-7xl text-nuit tracking-tight">
        {/* Espace en fin de ligne : les lecteurs d'écran lisent « boutique, couche », pas « boutique,couche ». */}
        {chapitre.titre.map((ligne, i) => (
          <span key={ligne} className="block">{i < chapitre.titre.length - 1 ? `${ligne} ` : ligne}</span>
        ))}
      </h2>
      <p className="mt-3 text-sm sm:text-base font-semibold text-nuit/80 max-w-xs">{chapitre.texte}</p>
    </motion.div>
  );
});

function ColisDefilant({ video, emballage }) {
  const refSection = useRef(null);
  const refsLegendes = useRef([]);
  const { scrollYProgress: p } = useScroll({ target: refSection, offset: ['start start', 'end end'] });

  // 3D seulement si WebGL est disponible (ce composant n'est monté qu'hors mouvement réduit).
  const [mode3D, setMode3D] = useState(() => webglDisponible());
  const revenirAuDessin = useCallback(() => setMode3D(false), []);
  // Vidéo réaliste si elle est fournie ; en cas d'échec de chargement, retour à la 3D (ou au dessin).
  const [modeVideo, setModeVideo] = useState(Boolean(video));
  const quitterLaVideo = useCallback(() => setModeVideo(false), []);
  // Scène d'emballage (GSAP) par défaut ; la 3D et le dessin restent disponibles (emballage={false}).

  const opaciteBlocTitre = useTransform(p, opaciteTitre);
  const yTitre = useTransform(p, decalageTitre);
  const visibiliteTitre = useTransform(p, (v) => (v < FIN_TITRE ? 'visible' : 'hidden'));

  const opaciteFinal = useTransform(p, opaciteBoutonFinal);
  const yFinal = useTransform(p, decalageBoutonFinal);
  const visibiliteFinal = useTransform(p, (v) => (v > 0.9 ? 'visible' : 'hidden'));

  const fond = useTransform(p, fondScene);
  const opaciteLueurs = useTransform(p, partSombre);
  const opaciteMarqueGeante = useTransform(p, opaciteMarque);
  const scaleMarque = useTransform(p, echelleMarque);
  const visibiliteMarque = useTransform(p, (v) => (v > 0.8 ? 'visible' : 'hidden'));

  const grandEcran = useGrandEcran();
  const xScene = useTransform(p, (v) => (grandEcran ? `${decalageHorizontal(v)}vw` : '0vw'));
  // Position de la boîte. Grand écran : arrivée fixe (en svh). Téléphone : mesurée d'après les textes affichés,
  // pour que la boîte ne passe jamais sous le titre, un chapitre, le bouton final ou la marque géante.
  const refScene = useRef(null);
  const refTitre = useRef(null);
  const refsChapitres = useRef([]);
  const refFinal = useRef(null);
  const refMarque = useRef(null);
  const zones = useRef(null);
  const yArrivee = useMotionValue('0px');
  const scaleArrivee = useMotionValue(1);
  const placer = useCallback((v) => {
    const z = zones.current;
    if (grandEcran || !z) {
      yArrivee.set(`${decalageArrivee(v)}svh`);
      scaleArrivee.set(echelleArrivee(v));
      return;
    }
    const { hauteur, cote } = z;
    const pose = (zone, boite) => placerDansZone({ hauteur, cote, zone, boite });
    const hero = pose(z.hero, BOITE_OUVERTE);
    const chapitres = pose(z.chapitres, BOITE_OUVERTE);
    const fin = pose(z.fin, BOITE_FERMEE);
    const cles = [0, 0.06, FIN_TITRE, 0.7, 0.8, 1];
    yArrivee.set(`${transform(cles, [hero.decalage, hero.decalage, chapitres.decalage, chapitres.decalage, fin.decalage, fin.decalage])(v)}px`);
    scaleArrivee.set(transform(cles, [hero.echelle, hero.echelle, chapitres.echelle, chapitres.echelle, fin.echelle, fin.echelle])(v));
  }, [grandEcran, yArrivee, scaleArrivee]);
  useMotionValueEvent(p, 'change', placer);

  useEffect(() => {
    const scene = refScene.current;
    if (!scene) return undefined;
    const mesurer = () => {
      const hauteur = scene.offsetHeight;
      const largeur = scene.offsetWidth;
      // Même formule que la scène d'emballage : min(94vw, 36rem, 62svh).
      const cote = Math.min(0.94 * largeur, 576, 0.62 * hauteur);
      const titre = refTitre.current;
      const basTitre = titre ? (titre.offsetParent?.offsetTop ?? 0) + titre.offsetTop + titre.offsetHeight : hauteur / 2;
      const hautsChapitres = refsChapitres.current.filter(Boolean).map((c) => c.offsetTop + 8);
      const final = refFinal.current;
      const marque = refMarque.current;
      zones.current = {
        hauteur,
        cote,
        // En bas, marge double : la rotation de présentation (perspective) agrandit un peu la boîte.
        hero: [basTitre + MARGE, hauteur - 2 * MARGE],
        chapitres: [HAUTEUR_BARRE + MARGE, (hautsChapitres.length ? Math.min(...hautsChapitres) : hauteur) - MARGE],
        fin: [(final ? final.offsetTop + final.offsetHeight : HAUTEUR_BARRE) + MARGE, (marque ? marque.offsetTop : hauteur) - MARGE],
      };
      placer(p.get());
    };
    mesurer();
    const observateur = typeof ResizeObserver === 'function' ? new ResizeObserver(mesurer) : null;
    // Les textes changent de hauteur quand la police d'affiche arrive : on les observe aussi.
    [scene, refTitre.current, refFinal.current, ...refsChapitres.current].filter(Boolean).forEach((el) => observateur?.observe(el));
    window.addEventListener('resize', mesurer);
    document.fonts?.ready?.then(mesurer).catch(() => {});
    document.fonts?.addEventListener?.('loadingdone', mesurer);
    return () => {
      observateur?.disconnect();
      window.removeEventListener('resize', mesurer);
      document.fonts?.removeEventListener?.('loadingdone', mesurer);
    };
  }, [placer, p]);

  const dessin = <SceneDessinee p={p} />;

  // -mt-16 : la scène passe sous la barre de navigation (transparente en haut de l'accueil) ; sans cela, le
  // bas de la scène sortirait de l'écran au chargement.
  return (
    <section ref={refSection} data-testid="colis-anime" className="relative -mt-16 h-[400svh] bg-nuit">
      <motion.div ref={refScene} data-testid="scene-colis" style={{ backgroundColor: fond }} className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Lueurs de fond : dégradés statiques, sans filtre coûteux ; seulement sur fond sombre. */}
        <motion.div aria-hidden="true" style={{ opacity: opaciteLueurs }} className="absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(122,20,38,0.55),transparent_50%),radial-gradient(circle_at_10%_100%,rgba(201,164,92,0.16),transparent_45%)]" />

        {/* Marque géante derrière le colis fermé (la face de la boîte dans la référence). */}
        <motion.p
          ref={refMarque}
          aria-hidden="true"
          style={{ opacity: opaciteMarqueGeante, scale: scaleMarque, visibility: visibiliteMarque }}
          className="absolute inset-x-0 top-[74%] md:top-[77%] text-center font-affiche text-kraft/90 leading-none whitespace-nowrap text-[13vw] md:text-[10vw] tracking-tight select-none"
        >
          Conakry<span className="text-primary">★</span>Market
        </motion.p>

        {/* Colis : vidéo si fournie, sinon 3D si possible, sinon (et pendant le chargement) version dessinée. */}
        {modeVideo ? (
          <ColisVideo progression={p} src={video.src} poster={video.poster} surEchec={quitterLaVideo} />
        ) : (
        <motion.div aria-hidden="true" style={{ x: xScene, y: yArrivee, scale: scaleArrivee }} className="absolute inset-0">
          {emballage ? (
            <SceneEmballage declencheur={refSection} />
          ) : mode3D ? (
            <RepliSurErreur repli={dessin}>
              <Suspense fallback={dessin}>
                <Scene3DColis progression={p} legendesRefs={refsLegendes} surEchec={revenirAuDessin} />
              </Suspense>
            </RepliSurErreur>
          ) : dessin}
        </motion.div>
        )}

        {CHAPITRES.map((c, i) => <Chapitre key={c.titre[0]} ref={(el) => { refsChapitres.current[i] = el; }} p={p} chapitre={c} />)}

        {/* Légendes (une seule copie, hors du calque masqué aux lecteurs d'écran). Pas avec l'emballage : les
            produits passent à cet endroit, et les chapitres portent déjà le message. */}
        {!emballage && (
        <motion.div
          style={{ x: xScene, paddingTop: `calc(50svh - ${LARGEUR_CARTON} * 0.62)` }}
          className="absolute inset-0 z-30 pointer-events-none flex justify-center [@media(max-height:480px)]:pl-[50%]"
        >
          <div style={{ maxWidth: `calc(${LARGEUR_CARTON} * 1.3)` }} className="grid grid-cols-3 gap-2 px-3 w-full h-max">
            {LEGENDES_COLIS.map((l, i) => (
              <Legende key={l} p={p} ref={(el) => { refsLegendes.current[i] = el; }}>{l}</Legende>
            ))}
          </div>
        </motion.div>
        )}

        <motion.div
          style={{ opacity: opaciteBlocTitre, y: yTitre, visibility: visibiliteTitre }}
          className={`absolute inset-x-0 top-0 z-40 px-5 sm:px-6 md:pl-12 lg:pl-20 pt-24 pb-10 text-center md:text-left bg-gradient-to-b from-nuit via-nuit/80 to-transparent md:bg-none md:bottom-0 md:flex md:items-center [@media(max-height:480px)]:pt-14 [@media(max-height:480px)]:text-left [@media(max-height:480px)]:pr-[50%]`}
        >
          <div ref={refTitre} className={`max-w-3xl mx-auto md:mx-0 md:max-w-[min(46vw,40rem)] [@media(max-height:480px)]:mx-0`}>
            <h1 className="font-affiche text-[2.75rem] sm:text-6xl lg:text-[5.5rem] text-white tracking-tight mb-3 sm:mb-5 leading-[0.95]">
              Créez votre boutique en ligne en 5 minutes
            </h1>
            <p className={`text-sm sm:text-lg text-gray-200 max-w-xl mx-auto md:mx-0 mb-4 sm:mb-8 leading-relaxed font-medium [@media(max-height:480px)]:hidden [@media(max-width:767px)_and_(max-height:700px)]:hidden`}>
              {TAGLINE}
            </p>
            <div className={`flex flex-row flex-wrap gap-2 sm:gap-3 justify-center md:justify-start items-center [@media(max-height:480px)]:justify-start`}>
              <Link to="/inscription" className={CLASSE_BOUTON_PRINCIPAL}>
                Créer ma boutique <FiArrowRight aria-hidden="true" />
              </Link>
              <a href="#comment-ca-marche" className={CLASSE_BOUTON_SECONDAIRE}>Comment ça marche</a>
            </div>
          </div>
        </motion.div>

        {/* Bouton de fin de parcours */}
        <motion.div
          ref={refFinal}
          style={{ opacity: opaciteFinal, y: yFinal, visibility: visibiliteFinal }}
          className={`absolute inset-x-0 top-[max(12%,5.5rem)] z-40 flex flex-col items-center gap-4 px-4 text-center [@media(max-height:480px)]:right-1/2`}
        >
          <p className="font-affiche text-white text-3xl sm:text-5xl leading-none">14 jours d'essai, sans engagement</p>
          <Link to="/inscription" className={CLASSE_BOUTON_PRINCIPAL}>
            Créer ma boutique <FiArrowRight aria-hidden="true" />
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Version mouvement réduit : hero simple, colis fermé, légendes       */
/* ------------------------------------------------------------------ */

function ColisStatique({ emballage }) {
  return (
    <section data-testid="colis-anime" className="relative bg-nuit overflow-hidden px-4 sm:px-6 pt-24 pb-16 text-center">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(122,20,38,0.55),transparent_50%),radial-gradient(circle_at_10%_100%,rgba(201,164,92,0.16),transparent_45%)]" />
      <div className="relative max-w-3xl mx-auto">
        <h1 className="font-affiche text-[2.75rem] sm:text-6xl lg:text-[5.5rem] text-white tracking-tight mb-5 leading-[0.95]">
          Créez votre boutique en ligne en 5 minutes
        </h1>
        <p className="text-base sm:text-lg md:text-xl text-gray-200 max-w-2xl mx-auto mb-8 leading-relaxed font-medium">{TAGLINE}</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mb-12">
          <Link to="/inscription" className={CLASSE_BOUTON_PRINCIPAL}>
            Créer ma boutique <FiArrowRight aria-hidden="true" />
          </Link>
          <a href="#comment-ca-marche" className={CLASSE_BOUTON_SECONDAIRE}>Comment ça marche</a>
        </div>
        {emballage ? (
          <EmballageFerme className="w-[min(80vw,22rem)] mx-auto mb-8" />
        ) : (
          <div aria-hidden="true" className="w-[min(70vw,18rem)] mx-auto mb-8">
            <ColisFerme className="w-full h-auto block" />
          </div>
        )}
        <ul className="grid gap-3 sm:grid-cols-3 text-sm sm:text-base font-semibold text-white">
          {LEGENDES_COLIS.map((l) => (
            <li key={l} className="rounded-xl bg-white/10 border border-white/15 px-4 py-3">{l}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function ColisAnime({ video = VIDEO_COLIS, emballage = true }) {
  const reduit = useMouvementReduit();
  return reduit ? <ColisStatique emballage={emballage} /> : <ColisDefilant video={video} emballage={emballage} />;
}
