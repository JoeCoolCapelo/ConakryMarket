// État pur de la scène 3D du colis en fonction de l'avancement du défilement p ∈ [0, 1].
// Aucune dépendance à Three.js : tout ce qui bouge dans sceneColis.js se déduit d'ici (pas d'horloge).
//
// Repère : le carton est centré sur x/z, son fond repose sur y = 0, son ouverture est à y = CARTON.hauteur.
// L'axe +z pointe vers la caméra au départ (face avant du carton).
//
// Déroulé (bornes de la spec) :
//  - ouverture 0 → 0,15 : produits groupés au-dessus du carton ouvert, montée douce ;
//  - éclaté    0,15 → 0,45 : les produits s'écartent, flottent et tournent lentement ;
//  - mise en carton 0,45 → 0,75 : chutes échelonnées (pagnes, puis téléphone, puis riz) ;
//  - fermeture 0,75 → 0,90 : petits rabats, puis grands rabats, puis adhésif ;
//  - finition  0,90 → 1 : étiquette ConakryMarket, puis tampon « Livré à Conakry ».

/** Dimensions du carton (unités monde). Utilisées aussi par sceneColis.js pour le cadrage. */
export const CARTON = Object.freeze({ largeur: 2.6, hauteur: 1.75, profondeur: 2.1, epaisseur: 0.045 });

export const PHASES = Object.freeze({
  ouverture: [0, 0.15],
  eclate: [0.15, 0.45],
  miseEnCarton: [0.45, 0.75],
  fermeture: [0.75, 0.9],
  finition: [0.9, 1],
});

const H = CARTON.hauteur;

// Fenêtres de chaque animation (sous-intervalles de p). Les fins restent strictement avant les bornes testées
// (0,75 et 0,9) pour éviter les arrondis flottants.
const FENETRES = Object.freeze({
  // Ordre de `rabats` : [avant, arrière, gauche, droite]. Les petits rabats (gauche/droite) se ferment d'abord,
  // les grands (avant/arrière) viennent par-dessus.
  rabats: [
    [0.815, 0.865],
    [0.8, 0.85],
    [0.755, 0.8],
    [0.765, 0.81],
  ],
  adhesif: [0.865, 0.895],
  etiquette: [0.9, 0.955],
  tampon: [0.95, 0.995],
});

// Pour chaque produit : position groupée (départ), position éclatée, position de repos dans le carton,
// fenêtre de chute, rotations (radians) et phase du flottement.
// Rangement (vu de l'avant, en plongée) : pagnes au fond à gauche, téléphone couché dessus, riz devant à
// droite. Les objets bas sont au fond pour ne pas être cachés par la paroi avant.
const PRODUITS = [
  {
    cle: 'pagnes',
    depart: { x: -0.85, y: H + 1.2, z: 0.1, rotY: 0.35, rotZ: 0.06 },
    eclate: { x: -2.3, y: H + 1.55, z: 0.45, rotY: -0.3, rotZ: 0.16 },
    repos: { x: -0.6, y: 0.34, z: -0.36, rotY: 0.1, rotZ: 0 },
    chute: [0.45, 0.58],
    phase: 0,
  },
  {
    cle: 'telephone',
    depart: { x: 0.05, y: H + 1.55, z: 0.35, rotY: -0.2, rotZ: -0.05 },
    eclate: { x: 0, y: H + 2.3, z: 0.75, rotY: 0.18, rotZ: -0.08 },
    // Couché sur les pagnes, écran vers le haut (rotX compense l'inclinaison propre du modèle, -0,12 ;
    // en ordre d'Euler XYZ, rotZ devient alors un pivot à plat).
    repos: { x: -0.58, y: 0.55, z: -0.3, rotX: -Math.PI / 2 + 0.12, rotY: 0, rotZ: -0.2 },
    chute: [0.53, 0.66],
    phase: 2.1,
  },
  {
    cle: 'riz',
    depart: { x: 0.85, y: H + 1.15, z: -0.1, rotY: -0.45, rotZ: -0.05 },
    eclate: { x: 2.3, y: H + 1.55, z: 0.35, rotY: 0.25, rotZ: -0.14 },
    repos: { x: 0.62, y: 0.71, z: 0.3, rotY: -0.2, rotZ: 0 },
    chute: [0.61, 0.74],
    phase: 4.2,
  },
];

// Les produits sont présentés plus grands en l'air (mise en valeur) qu'une fois rangés dans le carton.
const ECHELLE = { depart: 1.3, eclate: 1.4, repos: 1.1 };

// Clés de caméra (orbite autour d'un point visé). Interpolées en Hermite (tangentes Catmull-Rom) pour
// éviter les à-coups aux bornes de phases.
//  - angle : azimut (rad) autour de l'axe y, 0 = face avant (+z), positif = la caméra passe vers la droite ;
//  - elevation : angle (rad) au-dessus de l'horizontale, croît en fin de course pour montrer le dessus ;
//  - hauteur : y du point visé (monte pour cadrer les produits au-dessus du carton, redescend ensuite) ;
//  - distance : facteur de recul, 1 = cadrage du carton seul (calculé dans sceneColis.js selon l'écran) ;
//  - ouverture (calculée, voir etatColis) : poids de la correction d'ouverture sur écran large.
const CLES_CAMERA = {
  // La clé 0,62 garde le recul tant que le riz (dernier à tomber) est encore écarté ; à 0,75 la caméra
  // plonge pour qu'on voie les produits rangés par-dessus la paroi avant.
  p: [0, 0.15, 0.45, 0.62, 0.75, 0.9, 1],
  angle: [-0.5, -0.36, 0.04, 0.2, 0.3, 0.38, 0.42],
  elevation: [0.3, 0.32, 0.36, 0.62, 0.95, 0.84, 0.82],
  hauteur: [1.9, 2.1, 2.45, 2.0, 1.15, 0.95, 1.0],
  distance: [1.3, 1.35, 1.45, 1.4, 1.2, 0.95, 0.92],
};

/** Recul maximal (pic de l'éclaté) : sceneColis.js s'en sert pour savoir à quel point élargir le cadre. */
export const RECUL_ECLATE = 1.45;

const borner = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const avancement = (p, [a, b]) => borner((p - a) / (b - a));
const lisse = (t) => t * t * (3 - 2 * t);
const entreeSortieCubique = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const entreeQuad = (t) => t * t;

function hermite(cles, valeurs, p) {
  const n = cles.length;
  let i = 0;
  while (i < n - 2 && p > cles[i + 1]) i += 1;
  const p0 = cles[i];
  const p1 = cles[i + 1];
  const t = borner((p - p0) / (p1 - p0));
  const pente = (k) => {
    if (k === 0 || k === n - 1) return 0; // départ et arrivée posés
    const avant = (valeurs[k] - valeurs[k - 1]) / (cles[k] - cles[k - 1]);
    const apres = (valeurs[k + 1] - valeurs[k]) / (cles[k + 1] - cles[k]);
    if (avant * apres <= 0) return 0; // extremum ou palier : pas de dépassement
    const m = (valeurs[k + 1] - valeurs[k - 1]) / (cles[k + 1] - cles[k - 1]);
    // Bornage de Fritsch-Carlson : la courbe reste monotone entre deux clés.
    const limite = 3 * Math.min(Math.abs(avant), Math.abs(apres));
    return Math.sign(m) * Math.min(Math.abs(m), limite);
  };
  const h = p1 - p0;
  const m0 = pente(i) * h;
  const m1 = pente(i + 1) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * valeurs[i] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * valeurs[i + 1] + (t3 - t2) * m1;
}

function etatProduit(def, p) {
  // Montée douce pendant l'ouverture.
  const montee = lisse(avancement(p, PHASES.ouverture)) * 0.2;
  const eclat = entreeSortieCubique(avancement(p, PHASES.eclate));
  const tChute = avancement(p, def.chute);

  // Position « en l'air » : du groupé vers l'éclaté, avec un léger flottement et une lente rotation propres à p.
  const enVol = 1 - tChute;
  const flottement = 0.07 * Math.sin(p * Math.PI * 4 + def.phase) * enVol;
  const pivote = 0.22 * Math.sin(p * Math.PI * 3 + def.phase) * enVol;
  const air = {
    x: lerp(def.depart.x, def.eclate.x, eclat),
    y: lerp(def.depart.y + montee, def.eclate.y, eclat) + flottement,
    z: lerp(def.depart.z, def.eclate.z, eclat),
    rotY: lerp(def.depart.rotY, def.eclate.rotY, eclat) + pivote,
    rotZ: lerp(def.depart.rotZ, def.eclate.rotZ, eclat),
  };

  // Chute : on se place d'abord au-dessus du carton (x/z), puis on descend comme sous la pesanteur.
  const tHorizontal = entreeSortieCubique(borner(tChute / 0.6));
  const tVertical = entreeQuad(borner((tChute - 0.25) / 0.75));
  const tRotation = lisse(tChute);

  return {
    cle: def.cle,
    x: lerp(air.x, def.repos.x, tHorizontal),
    y: lerp(air.y, def.repos.y, tVertical),
    z: lerp(air.z, def.repos.z, tHorizontal),
    rotX: lerp(0, def.repos.rotX ?? 0, tRotation),
    rotY: lerp(air.rotY, def.repos.rotY, tRotation),
    rotZ: lerp(air.rotZ, def.repos.rotZ, tRotation),
    echelle: tChute > 0
      ? lerp(ECHELLE.eclate, ECHELLE.repos, tRotation)
      : lerp(ECHELLE.depart, ECHELLE.eclate, eclat),
    dansCarton: tChute >= 1,
  };
}

/**
 * État complet de la scène pour un avancement p (borné à [0, 1]).
 * `rabats` : [avant, arrière, gauche, droite], 0 = ouvert (penché vers l'extérieur), 1 = fermé à plat.
 */
export function etatColis(pBrut) {
  const p = borner(Number.isFinite(pBrut) ? pBrut : 0);
  const k = CLES_CAMERA;
  return {
    produits: PRODUITS.map((def) => etatProduit(def, p)),
    rabats: FENETRES.rabats.map((f) => lisse(avancement(p, f))),
    adhesif: lisse(avancement(p, FENETRES.adhesif)),
    etiquette: lisse(avancement(p, FENETRES.etiquette)),
    tampon: lisse(avancement(p, FENETRES.tampon)),
    camera: {
      angle: hermite(k.p, k.angle, p),
      elevation: hermite(k.p, k.elevation, p),
      hauteur: hermite(k.p, k.hauteur, p),
      distance: hermite(k.p, k.distance, p),
      // 1 tant que le titre est affiché, 0 dès le début de l'éclaté : sceneColis.js s'en sert, sur écran large
      // seulement, pour reculer et remonter le point visé afin que le colis reste sous le titre.
      ouverture: 1 - lisse(avancement(p, [0.06, 0.15])),
    },
  };
}
