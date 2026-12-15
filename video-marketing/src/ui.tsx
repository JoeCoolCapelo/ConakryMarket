import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { continueRender, delayRender } from 'remotion';
import { C, E, lerp, prog } from './motion';
import layout from './layout.json';

export const ANTON = 'Anton';
export const INTER = 'Inter';
// Polices copiées dans public/fonts : le rendu ne dépend pas d'Internet.
const POLICES: [string, string, string][] = [
  ['Anton', '400', 'anton-latin-400-normal.woff2'],
  ['Inter', '500', 'inter-latin-500-normal.woff2'],
  ['Inter', '600', 'inter-latin-600-normal.woff2'],
  ['Inter', '700', 'inter-latin-700-normal.woff2'],
  ['Inter', '800', 'inter-latin-800-normal.woff2'],
];
let promessePolices: Promise<unknown> | null = null;
const chargerPolices = () => {
  if (!promessePolices) {
    promessePolices = Promise.all(
      POLICES.map(([famille, graisse, fichier]) =>
        new FontFace(famille, `url(${staticFile(`fonts/${fichier}`)}) format('woff2')`, { weight: graisse }).load().then((ff) => document.fonts.add(ff)),
      ),
    ).catch((e) => console.error('polices', e));
  }
  return promessePolices;
};

/** À monter une fois dans la composition : bloque l'image tant que les polices ne sont pas prêtes. */
export const usePolices = () => {
  const [poignee] = React.useState(() => delayRender('Chargement des polices'));
  React.useEffect(() => {
    chargerPolices().finally(() => continueRender(poignee));
  }, [poignee]);
};

// ---------------------------------------------------------------------------
// Fond : crème du site + anneaux concentriques orange qui respirent (radial-ripple-phone-chips)
// ---------------------------------------------------------------------------
const ANNEAUX = [1500, 1180, 880, 600];
export const Fond: React.FC<{ cy?: number; force?: number }> = ({ cy = 1080, force = 1 }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 50% ${(cy / 1920) * 100}%, #FFFFFF 0%, ${C.creme} 55%, ${C.cremeAlt} 100%)` }}>
      {ANNEAUX.map((d, i) => (
        <div
          key={d}
          style={{
            position: 'absolute', left: 540 - d / 2, top: cy - d / 2, width: d, height: d, borderRadius: '50%',
            background: `rgba(234,88,12,${(0.035 + i * 0.018) * force})`,
            // décalage de phase de 1.7 rad entre anneaux : l'onde part du centre
            transform: `scale(${1 + 0.05 * Math.sin(t * 1.1 + i * 1.7)})`,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Socle blanc sous le téléphone (la référence Pinterest)
// ---------------------------------------------------------------------------
export const Socle: React.FC<{ x?: number; y: number; w?: number; opacity?: number }> = ({ x = 540, y, w = 760, opacity = 1 }) => (
  <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w, height: 190, opacity }}>
    <div style={{ position: 'absolute', left: 0, top: 40, width: w, height: 150, borderRadius: '50%', background: 'linear-gradient(180deg,#F1ECE4,#E2DBD0)', boxShadow: '0 40px 60px rgba(120,60,20,.18)' }} />
    <div style={{ position: 'absolute', left: 0, top: 40, width: w, height: 70, background: 'linear-gradient(180deg,#F7F4EF,#E9E3DA)' }} />
    <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: 80, borderRadius: '50%', background: 'radial-gradient(60% 60% at 50% 40%, #FFFFFF, #F4EFE8)' }} />
  </div>
);

// ---------------------------------------------------------------------------
// Téléphone : vraie capture du site, défilement vertical
// ---------------------------------------------------------------------------
export const ECRAN_W = 540;
/** Barre d'état du téléphone : le contenu du site commence dessous (l'encoche ne cache rien). */
export const BARRE = 58;
export const ECRAN_H = Math.round(ECRAN_W * (844 / 390));
const ECHELLE = ECRAN_W / 390;

type CaptureNom = keyof typeof layout;
export const hauteurPage = (nom: CaptureNom) => layout[nom].pageH * ECHELLE;

export const Telephone: React.FC<{
  capture: CaptureNom;
  defil?: number; // en pixels de page (CSS 390 px)
  capture2?: CaptureNom; // fondu vers une seconde capture
  defil2?: number;
  fondu?: number;
  onglets?: boolean;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ capture, defil = 0, capture2, defil2 = 0, fondu = 0, onglets = false, style, children }) => {
  const couche = (nom: CaptureNom, d: number, op: number) => (
    <Img
      src={staticFile(`captures/${nom}.png`)}
      style={{ position: 'absolute', left: 0, top: BARRE - d * ECHELLE, width: ECRAN_W, height: hauteurPage(nom), opacity: op }}
    />
  );
  return (
    <div
      style={{
        position: 'absolute', width: ECRAN_W + 36, height: ECRAN_H + 36, padding: 18, borderRadius: 86,
        background: 'linear-gradient(145deg,#2A2523,#0F0D0C)',
        boxShadow: '0 60px 90px rgba(124,45,18,.30), 0 18px 30px rgba(28,25,23,.25), inset 0 0 0 3px #3A3330',
        ...style,
      }}
    >
      <div style={{ position: 'relative', width: ECRAN_W, height: ECRAN_H, borderRadius: 70, overflow: 'hidden', background: '#fff' }}>
        {couche(capture, defil, 1)}
        {capture2 && fondu > 0 ? couche(capture2, defil2, fondu) : null}
        {onglets ? (
          <Img src={staticFile('captures/onglets-fanta.png')} style={{ position: 'absolute', left: 0, bottom: 0, width: ECRAN_W }} />
        ) : null}
        {/* reflet discret du verre */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,0) 32%)' }} />
        {/* barre d'état + encoche */}
        <div style={{ position: 'absolute', left: 0, top: 0, width: ECRAN_W, height: BARRE, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 44px 0', font: `700 22px ${INTER}`, color: C.encre }}>
          <span>9:41</span>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ width: 26, height: 13, borderRadius: 4, border: `2px solid ${C.encre}`, display: 'inline-block', position: 'relative' }}><span style={{ position: 'absolute', inset: 1.5, right: 5, background: C.encre, borderRadius: 1.5 }} /></span>
          </span>
        </div>
        <div style={{ position: 'absolute', left: ECRAN_W / 2 - 66, top: 12, width: 132, height: 36, borderRadius: 20, background: '#0F0D0C' }} />
        <div style={{ position: 'absolute', left: 0, top: BARRE, right: 0, bottom: 0 }}>{children}</div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Titre mot par mot : montée + flou + opacité sur la même courbe (blur-slide)
// ---------------------------------------------------------------------------
export const Mots: React.FC<{
  texte: string;
  debut: number;
  pas?: number; // images entre deux mots
  duree?: number;
  dy?: number;
  sortie?: number; // image de sortie (montée + fondu)
  style?: React.CSSProperties;
  couleurs?: Record<number, string>;
}> = ({ texte, debut, pas = 4, duree = 16, dy = 60, sortie, style, couleurs = {} }) => {
  const f = useCurrentFrame();
  const out = sortie === undefined ? 0 : prog(f, sortie, sortie + 12, E.inCubic);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: '0.28em', ...style }}>
      {texte.split(' ').map((m, i) => {
        const p = prog(f, debut + i * pas, debut + i * pas + duree, E.outCubic);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              opacity: p * (1 - out),
              transform: `translateY(${lerp(p, dy, 0) - out * 40}px)`,
              filter: `blur(${(1 - p) * 14 + out * 8}px)`,
              color: couleurs[i],
            }}
          >
            {m}
          </span>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Pastille blanche qui « pop » puis flotte (chips de radial-ripple-phone-chips)
// ---------------------------------------------------------------------------
export const Pastille: React.FC<{
  debut: number;
  x: number;
  y: number;
  phase?: number;
  sortie?: number;
  ancre?: 'gauche' | 'droite' | 'centre';
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ debut, x, y, phase = 0, sortie, ancre = 'centre', children, style }) => {
  const f = useCurrentFrame();
  const p = prog(f, debut, debut + 14, (v) => E.outBack(v, 2.2));
  const flotte = Math.sin((f / 30) * Math.PI * 0.9 + phase) * 8 * prog(f, debut + 14, debut + 30);
  const out = sortie === undefined ? 0 : prog(f, sortie, sortie + 10, E.inCubic);
  const tx = ancre === 'gauche' ? '0%' : ancre === 'droite' ? '-100%' : '-50%';
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y,
        transform: `translate(${tx},-50%) translateY(${flotte}px) scale(${lerp(p, 0.6, 1) * (1 - out * 0.3)})`,
        opacity: prog(f, debut, debut + 6) * (1 - out),
        background: '#fff', borderRadius: 999, padding: '22px 34px',
        boxShadow: '0 22px 44px rgba(124,45,18,.18)',
        font: `700 34px ${INTER}`, color: C.encre, whiteSpace: 'nowrap',
        display: 'flex', alignItems: 'center', gap: 16,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

// ---------------------------------------------------------------------------
// En-tête d'étape : grand numéro orange + titre condensé
// ---------------------------------------------------------------------------
export const EnteteEtape: React.FC<{ numero: number; titre: string; debut: number; sortie: number; y?: number }> = ({ numero, titre, debut, sortie, y = 150 }) => {
  const f = useCurrentFrame();
  const p = prog(f, debut, debut + 16, (v) => E.outBack(v, 1.6));
  const out = prog(f, sortie, sortie + 12, E.inCubic);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <div
        style={{
          width: 118, height: 118, borderRadius: '50%', background: C.orange, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', font: `400 76px ${ANTON}`,
          transform: `scale(${p * (1 - out)})`, boxShadow: '0 18px 34px rgba(234,88,12,.35)',
        }}
      >
        {numero}
      </div>
      <Mots texte={titre} debut={debut + 6} sortie={sortie} style={{ font: `400 104px ${ANTON}`, color: C.encre, lineHeight: 1.02, textTransform: 'uppercase', padding: '0 60px', textAlign: 'center' }} />
    </div>
  );
};

/** Une carte produit découpée de la vitrine, qui flotte. */
export const CarteFlottante: React.FC<{
  src: string;
  debut: number;
  x: number;
  y: number;
  w?: number;
  rot?: number;
  phase?: number;
  sortie?: number;
  versX?: number;
}> = ({ src, debut, x, y, w = 250, rot = 0, phase = 0, sortie, versX = 0 }) => {
  const f = useCurrentFrame();
  const p = prog(f, debut, debut + 20, (v) => E.outBack(v, 1.8));
  const flot = Math.sin((f / 30) * 1.4 + phase);
  const out = sortie === undefined ? 0 : prog(f, sortie, sortie + 16, E.inCubic);
  return (
    <div
      style={{
        position: 'absolute', left: x + versX * out, top: y, width: w, padding: 12, background: C.creme, borderRadius: 30,
        boxShadow: '0 30px 50px rgba(124,45,18,.22)',
        transform: `translate(-50%,-50%) translateY(${lerp(p, 140, 0) + flot * 14}px) rotate(${rot + flot * 2}deg) scale(${lerp(p, 0.5, 1)})`,
        opacity: prog(f, debut, debut + 8) * (1 - out),
      }}
    >
      <Img src={staticFile(src)} style={{ width: '100%', borderRadius: 20, display: 'block' }} />
    </div>
  );
};

export const Logo: React.FC<{ taille?: number }> = ({ taille = 64 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: taille * 0.3 }}>
    <Img src={staticFile('logo.jpg')} style={{ width: taille * 1.25, height: taille * 1.25, borderRadius: taille * 0.3 }} />
    <div style={{ font: `800 ${taille}px ${INTER}`, letterSpacing: -taille * 0.03, color: C.encre }}>
      Conakry<span style={{ color: C.orange }}>Market</span>
    </div>
  </div>
);
