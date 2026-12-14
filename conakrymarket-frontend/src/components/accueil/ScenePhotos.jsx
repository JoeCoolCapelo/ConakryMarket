import React from 'react';
import { motion, transform, useTransform } from 'framer-motion';

// Version photo du colis : deux images fixes « mises en mouvement » par le défilement, comme le produit de la
// vidéo de référence. La caméra parcourt d'abord les produits (gros plans successifs), puis les produits
// descendent et s'effacent pendant que la boîte monte et s'impose, pour la composition de marque finale.
// Même chronologie que la 3D (ouverture 0–0,15, éclaté 0,15–0,45, mise en carton 0,45–0,75, finition 0,75–1).

// Gros plans pendant l'éclaté : point visé dans l'image (en % de sa largeur et de sa hauteur) et grossissement.
// Ordre : vue d'ensemble, casque, téléphone, baskets, retour à la vue d'ensemble.
const PARCOURS = {
  bornes: [0.15, 0.22, 0.3, 0.38, 0.45],
  cibleX: [50, 18, 44, 82, 50],
  cibleY: [50, 76, 72, 82, 50],
  zoom: [1, 1.7, 1.7, 1.7, 1],
};
const cibleX = transform(PARCOURS.bornes, PARCOURS.cibleX);
const cibleY = transform(PARCOURS.bornes, PARCOURS.cibleY);
const zoom = transform(PARCOURS.bornes, PARCOURS.zoom);

// Décalage (en % de la taille de l'image) qui amène le point visé au centre du cadre, pour un grossissement z.
// framer-motion écrit « translate(...) scale(z) » : la translation n'est pas grossie, d'où le facteur z.
// Bornée à (z − 1) × 50 % pour que l'image couvre toujours le cadre (pas de bord vide).
export function recadrage(cx, cy, z) {
  const max = (z - 1) * 50;
  const borne = (v) => Math.min(max, Math.max(-max, v)) || 0; // || 0 : jamais -0
  return { x: borne(z * (50 - cx)), y: borne(z * (50 - cy)) };
}

// Mise en carton : les produits rapetissent, descendent et s'effacent ; la boîte monte et apparaît.
export const opaciteProduits = transform([0.5, 0.64], [1, 0]);
const echelleProduits = transform([0.45, 0.64], [1, 0.55]);
const descenteProduits = transform([0.45, 0.64], [0, 8]);
export const opaciteBoite = transform([0.52, 0.66], [0, 1]);
const echelleBoite = transform([0.52, 0.7, 1], [0.7, 1, 1.06]);
const monteeBoite = transform([0.52, 0.7], [10, 0]);

const CADRE = 'absolute left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[1.75rem] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] ring-1 ring-black/10';

/**
 * - p : MotionValue (0 → 1) du défilement ;
 * - produits, colis : adresses des deux images ;
 * - surEchec : appelé si une image ne se charge pas (ColisAnime revient alors à la 3D ou au dessin).
 */
export default function ScenePhotos({ p, produits, colis, surEchec }) {
  const imgX = useTransform(p, (v) => `${recadrage(cibleX(v), cibleY(v), zoom(v)).x}%`);
  const imgY = useTransform(p, (v) => `${recadrage(cibleX(v), cibleY(v), zoom(v)).y}%`);
  const imgEchelle = useTransform(p, zoom);

  const opaciteP = useTransform(p, opaciteProduits);
  const echelleP = useTransform(p, echelleProduits);
  const yP = useTransform(p, (v) => `${descenteProduits(v)}%`);
  const visibiliteP = useTransform(p, (v) => (v < 0.64 ? 'visible' : 'hidden'));

  const opaciteB = useTransform(p, opaciteBoite);
  const echelleB = useTransform(p, echelleBoite);
  const yB = useTransform(p, (v) => `${monteeBoite(v)}%`);
  const visibiliteB = useTransform(p, (v) => (v > 0.52 ? 'visible' : 'hidden'));

  return (
    <div data-testid="colis-photos" className="absolute inset-0">
      <motion.div style={{ opacity: opaciteB, scale: echelleB, y: yB, visibility: visibiliteB }} className="absolute inset-0">
        <div className={`${CADRE} top-[54%] w-[min(92vw,34rem,75svh)] aspect-[595/363]`}>
          <img src={colis} alt="" decoding="async" onError={surEchec} className="w-full h-full object-cover" />
        </div>
      </motion.div>
      <motion.div style={{ opacity: opaciteP, scale: echelleP, y: yP, visibility: visibiliteP }} className="absolute inset-0">
        <div className={`${CADRE} top-1/2 w-[min(88vw,34rem,62svh)] aspect-[529/475]`}>
          <motion.img
            src={produits}
            alt=""
            decoding="async"
            fetchpriority="high"
            onError={surEchec}
            style={{ x: imgX, y: imgY, scale: imgEchelle }}
            className="w-full h-full object-cover will-change-transform"
          />
        </div>
      </motion.div>
    </div>
  );
}
