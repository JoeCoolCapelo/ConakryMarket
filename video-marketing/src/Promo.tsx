import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { usePolices } from './ui';
import { Accroche, Commande, Etape1, Etape2, Etape3, Fin, Revelation, TableauDeBord, Vitrines } from './scenes';

// Seule source de vérité du minutage (30 images/s).
const DUREES = { accroche: 150, revelation: 300, etape1: 240, etape2: 240, etape3: 240, vitrines: 300, commande: 300, tableau: 240, fin: 300 };
type Nom = keyof typeof DUREES;
export const SHOTS = (() => {
  let from = 0;
  const r = {} as Record<Nom, { from: number; dur: number }>;
  (Object.keys(DUREES) as Nom[]).forEach((k) => { r[k] = { from, dur: DUREES[k] }; from += DUREES[k]; });
  return r;
})();
export const TOTAL = Object.values(DUREES).reduce((a, b) => a + b, 0);

const SCENES: Record<Nom, React.FC> = {
  accroche: Accroche, revelation: Revelation, etape1: Etape1, etape2: Etape2, etape3: Etape3,
  vitrines: Vitrines, commande: Commande, tableau: TableauDeBord, fin: Fin,
};

// Bruitages calés sur les actions à l'image (images relatives au début de chaque plan).
const S = SHOTS;
export const SFX: { from: number; src: string; volume: number; dur?: number }[] = [
  // accroche : les messages arrivent (volume dégressif)
  ...[0, 1, 2, 3].map((i) => ({ from: S.accroche.from + 40 + i * 12, src: 'ui-message-pop.mp3', volume: 0.5 - i * 0.07 })),
  // révélation : passage + téléphone qui monte, cartes qui arrivent
  { from: S.revelation.from - 6, src: 'whoosh-fast.mp3', volume: 0.55 },
  { from: S.revelation.from + 6, src: 'impact-deep-whoosh.mp3', volume: 0.45, dur: 60 },
  ...[0, 1, 2, 3].map((i) => ({ from: S.revelation.from + 80 + i * 16, src: 'swoosh-quick.mp3', volume: 0.32 - i * 0.04 })),
  { from: S.revelation.from + 278, src: 'air-woosh-quick.mp3', volume: 0.4 },
  // étapes
  { from: S.etape1.from, src: 'whoosh-fast.mp3', volume: 0.5 },
  { from: S.etape1.from + 36, src: 'switch-tap.mp3', volume: 0.35 }, // le champ prend le focus
  { from: S.etape1.from + 70, src: 'swoosh-quick.mp3', volume: 0.25 }, // pastille
  { from: S.etape1.from + 96, src: 'swoosh-quick.mp3', volume: 0.22 }, // pastille
  { from: S.etape2.from, src: 'whoosh-fast.mp3', volume: 0.5 },
  { from: S.etape2.from + 96, src: 'switch-tap.mp3', volume: 0.35 },
  { from: S.etape2.from + 150, src: 'switch-tap.mp3', volume: 0.5 },
  { from: S.etape2.from + 156, src: 'sparkle-touch.mp3', volume: 0.45 },
  { from: S.etape3.from, src: 'whoosh-fast.mp3', volume: 0.5 },
  { from: S.etape3.from + 96, src: 'switch-tap.mp3', volume: 0.5 },
  ...[0, 1, 2].map((i) => ({ from: S.etape3.from + 112 + i * 8, src: 'swoosh-quick.mp3', volume: 0.35 - i * 0.06 })),
  // vitrines
  { from: S.vitrines.from, src: 'wind-swoosh-short.mp3', volume: 0.5 },
  { from: S.vitrines.from + 70, src: 'swoosh-quick.mp3', volume: 0.28 },
  { from: S.vitrines.from + 84, src: 'swoosh-quick.mp3', volume: 0.24 },
  // commande
  { from: S.commande.from, src: 'whoosh-fast.mp3', volume: 0.5 },
  { from: S.commande.from + 92, src: 'switch-tap.mp3', volume: 0.5 },
  { from: S.commande.from + 204, src: 'switch-tap.mp3', volume: 0.5 }, // « Confirmer la commande »
  { from: S.commande.from + 216, src: 'ui-message-pop.mp3', volume: 0.6 }, // notification du vendeur
  // tableau de bord : « 0 GNF » frappe
  { from: S.tableau.from, src: 'whoosh-fast.mp3', volume: 0.5 },
  { from: S.tableau.from + 140, src: 'bass-hit-short.mp3', volume: 0.7 },
  // fin : logo, puis bouton
  { from: S.fin.from, src: 'air-woosh-quick.mp3', volume: 0.45 },
  { from: S.fin.from + 6, src: 'shimmer-sparkle-sweep.mp3', volume: 0.45, dur: 75 },
  { from: S.fin.from + 64, src: 'impact-deep-whoosh.mp3', volume: 0.5, dur: 60 },
];

export const Promo: React.FC<{ bgm: boolean }> = ({ bgm }) => {
  const f = useCurrentFrame();
  usePolices();
  return (
    <AbsoluteFill style={{ background: '#FFFBEB' }}>
      {(Object.keys(SCENES) as Nom[]).map((k) => {
        const Scene = SCENES[k];
        return (
          <Sequence key={k} from={SHOTS[k].from} durationInFrames={SHOTS[k].dur} name={k}>
            <Scene />
          </Sequence>
        );
      })}
      {bgm ? (
        <Audio src={staticFile('audio/house-vibez.mp3')} volume={() => interpolate(f, [0, 20, TOTAL - 60, TOTAL], [0, 0.55, 0.55, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      ) : null}
      {SFX.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={s.dur ?? 45} name={`sfx ${s.src}`}>
          <Audio src={staticFile(`audio/${s.src}`)} volume={s.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
