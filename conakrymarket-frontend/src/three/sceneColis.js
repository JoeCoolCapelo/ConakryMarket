// Construction et rendu Three.js de la scène du colis (carton kraft, rabats, adhésif, étiquette, tampon,
// pagnes en wax, téléphone, sac de riz). Aucun code n'est exécuté au chargement du module : tout est créé
// dans creerSceneColis(). Le module n'est importé par aucun test (jsdom n'a pas WebGL).
//
// Rien n'est animé à l'horloge : maj(p) applique etatColis(p) puis rend une seule image.
// Si WebGL est indisponible, le constructeur de WebGLRenderer lève une erreur : à l'appelant de basculer
// sur la version dessinée.
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  HemisphereLight,
  DirectionalLight,
  Group,
  Mesh,
  BoxGeometry,
  PlaneGeometry,
  CylinderGeometry,
  LatheGeometry,
  TorusGeometry,
  ExtrudeGeometry,
  Shape,
  Vector2,
  Vector3,
  MeshStandardMaterial,
  ShadowMaterial,
  CanvasTexture,
  SRGBColorSpace,
  RepeatWrapping,
  PCFShadowMap,
  ACESFilmicToneMapping,
} from 'three';
import { etatColis, CARTON, RECUL_ECLATE } from './etatColis';

// ---------------------------------------------------------------------------------------------------------
// Constantes visuelles
// ---------------------------------------------------------------------------------------------------------

const ORANGE = '#EA580C';
const VERT = '#047857';
const CREME = '#FFF7ED';
const POLICE = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const { largeur: W, hauteur: H, profondeur: D, epaisseur: E } = CARTON;

/** Ouverture des rabats : à 0 (ouvert) ils sont relevés puis penchés de ce surplus vers l'extérieur (rad). */
const PENCHE_OUVERT = 0.6;
const ANGLE_OUVERT = Math.PI / 2 + PENCHE_OUVERT;
const LONGUEUR_GRAND_RABAT = D / 2 - 0.01;
const LONGUEUR_PETIT_RABAT = 0.85;

// Cadrage (voir redimensionner) : en paysage le carton occupe ~la moitié de la hauteur de l'écran (un peu plus
// en fin de course, quand le plancher de plongée entre en jeu), centré, sans dépasser une fraction de la
// largeur (en portrait c'est la largeur qui limite).
const FOV = 35; // degrés, vertical
const CADRAGE = Object.freeze({
  // Hauteur apparente du carton (parois + dessus vu en plongée + rabats ouverts), en unités monde.
  hauteurVisee: H * 1.35,
  // Largeur apparente : diagonale de l'empreinte au sol (pire cas quand la caméra tourne).
  largeurVisee: Math.hypot(W, D),
  fractionHauteur: 0.5,
  fractionLargeur: 0.8, // marge pour la perspective (le coin avant est plus proche, donc plus large)
  // Largeur occupée par les produits au pic de l'éclaté (x = ±2,3, échelle 1,4, marge de perspective).
  largeurEclate: 6.8,
  fractionLargeurEclate: 0.94,
  // Plongée : hauteur apparente ≈ H·cos(e) + (D + 1,2)·sin(e) (dessus vu d'en haut + rabats ouverts penchés).
  // Sert de plancher à la distance : en portrait la largeur impose déjà bien plus, il ne s'y active jamais.
  fractionHauteurPlongee: 0.55,
  // Ouverture sur écran large : produits + carton (y de 0 à ~4,1) tiennent dans les 42 % du bas du canvas,
  // centrés 18 % sous le milieu, pour laisser le titre et les boutons libres. Poids 0 si aspect <= 1
  // (mobile inchangé), 1 dès 1,4. Ce cadrage s'ajoute à la transformation CSS d'arrivée de ColisAnime.
  ouverture: { hauteurGroupe: 4.1, fractionLibre: 0.42, decalage: 0.18, aspectDebut: 1, aspectPlein: 1.4 },
});

// ---------------------------------------------------------------------------------------------------------
// Outils de dessin (canvas 2D)
// ---------------------------------------------------------------------------------------------------------

// Générateur pseudo-aléatoire déterministe (mulberry32) : textures identiques à chaque chargement.
function aleatoire(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nouveauCanvas(largeur, hauteur) {
  const c = document.createElement('canvas');
  c.width = largeur;
  c.height = hauteur;
  return [c, c.getContext('2d')];
}

function rectArrondi(ctx, x, y, l, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + l, y, x + l, y + h, r);
  ctx.arcTo(x + l, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + l, y, r);
  ctx.closePath();
}

function lignesCoupees(ctx, texte, largeurMax) {
  const mots = texte.split(' ');
  const lignes = [];
  let ligne = '';
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ctx.measureText(essai).width > largeurMax && ligne) {
      lignes.push(ligne);
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

// Bruit fin pixel par pixel (grain du papier ou de la toile).
function grain(ctx, l, h, rnd, amplitude) {
  const img = ctx.getImageData(0, 0, l, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amplitude;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
}

// Kraft : fond chaud, taches douces, grain, fibres courtes claires et foncées.
function dessinerKraft(ctx, taille, graine, relief) {
  const rnd = aleatoire(graine);
  ctx.fillStyle = relief ? '#808080' : '#C69A68';
  ctx.fillRect(0, 0, taille, taille);
  for (let i = 0; i < 70; i += 1) {
    const x = rnd() * taille;
    const y = rnd() * taille;
    const r = taille * (0.05 + rnd() * 0.18);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const sombre = rnd() < 0.5;
    const teinte = relief ? (sombre ? '0,0,0' : '255,255,255') : sombre ? '110,70,35' : '235,200,150';
    g.addColorStop(0, `rgba(${teinte},0.07)`);
    g.addColorStop(1, `rgba(${teinte},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  grain(ctx, taille, taille, rnd, relief ? 40 : 16);
  const echelle = taille / 1024;
  for (let i = 0; i < 1600; i += 1) {
    const x = rnd() * taille;
    const y = rnd() * taille;
    const longueur = (4 + rnd() * 16) * echelle;
    const angle = rnd() * Math.PI;
    const clair = rnd() < 0.45;
    ctx.strokeStyle = relief
      ? clair ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.3)'
      : clair ? 'rgba(245,215,170,0.22)' : 'rgba(85,52,24,0.18)';
    ctx.lineWidth = (0.5 + rnd() * 0.9) * echelle * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * longueur * 0.5 + (rnd() - 0.5) * 3 * echelle,
      y + Math.sin(angle) * longueur * 0.5 + (rnd() - 0.5) * 3 * echelle,
      x + Math.cos(angle) * longueur,
      y + Math.sin(angle) * longueur,
    );
    ctx.stroke();
  }
}

// Tranche de carton ondulé (cannelures), pour le dessus des parois.
function dessinerTranche(ctx, l, h) {
  ctx.fillStyle = '#B9895A';
  ctx.fillRect(0, 0, l, h);
  const pas = l / 90;
  for (let x = 0; x < l; x += pas) {
    ctx.fillStyle = 'rgba(80,48,20,0.45)';
    ctx.fillRect(x, 0, pas * 0.35, h);
  }
  ctx.fillStyle = 'rgba(225,190,140,0.6)';
  ctx.fillRect(0, 0, l, h * 0.18);
  ctx.fillRect(0, h * 0.82, l, h * 0.18);
}

// Wax 1 : fond crème, « yeux » concentriques orange à cœur vert, losanges orange.
function dessinerWax1(ctx, t) {
  ctx.fillStyle = CREME;
  ctx.fillRect(0, 0, t, t);
  const pas = t / 6;
  for (let ligne = -1; ligne <= 6; ligne += 1) {
    for (let col = -1; col <= 6; col += 1) {
      const x = col * pas + (ligne % 2 ? pas / 2 : 0) + pas / 2;
      const y = ligne * pas + pas / 2;
      ctx.lineWidth = pas * 0.11;
      ctx.strokeStyle = ORANGE;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = pas * 0.05;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = VERT;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = CREME;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.055, 0, Math.PI * 2);
      ctx.fill();
      // Losange entre deux yeux
      ctx.fillStyle = ORANGE;
      const lx = x + pas / 2;
      const ly = y + pas / 2;
      ctx.beginPath();
      ctx.moveTo(lx, ly - pas * 0.09);
      ctx.lineTo(lx + pas * 0.06, ly);
      ctx.lineTo(lx, ly + pas * 0.09);
      ctx.lineTo(lx - pas * 0.06, ly);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Wax 2 : fond vert, feuilles crème à nervure orange, pois crème.
function dessinerWax2(ctx, t) {
  ctx.fillStyle = VERT;
  ctx.fillRect(0, 0, t, t);
  const pas = t / 5;
  for (let ligne = -1; ligne <= 5; ligne += 1) {
    for (let col = -1; col <= 5; col += 1) {
      const x = col * pas + (ligne % 2 ? pas / 2 : 0) + pas / 2;
      const y = ligne * pas + pas / 2;
      const angle = (ligne + col) % 2 ? Math.PI / 4 : -Math.PI / 4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = CREME;
      ctx.beginPath();
      ctx.ellipse(0, 0, pas * 0.38, pas * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = pas * 0.05;
      ctx.beginPath();
      ctx.moveTo(-pas * 0.34, 0);
      ctx.lineTo(pas * 0.34, 0);
      ctx.stroke();
      ctx.lineWidth = pas * 0.025;
      for (let k = -2; k <= 2; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * pas * 0.1, 0);
        ctx.lineTo(k * pas * 0.1 + pas * 0.06, -pas * 0.1);
        ctx.moveTo(k * pas * 0.1, 0);
        ctx.lineTo(k * pas * 0.1 + pas * 0.06, pas * 0.1);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = CREME;
      ctx.beginPath();
      ctx.arc(x + pas / 2, y, pas * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Wax 3 : fond orange, vagues crème, cercles verts à cœur crème.
function dessinerWax3(ctx, t) {
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, 0, t, t);
  const pas = t / 4;
  ctx.strokeStyle = CREME;
  ctx.lineWidth = pas * 0.12;
  for (let ligne = 0; ligne <= 4; ligne += 1) {
    ctx.beginPath();
    for (let x = 0; x <= t; x += 4) {
      const y = ligne * pas + Math.sin((x / t) * Math.PI * 4) * pas * 0.18;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let ligne = 0; ligne < 4; ligne += 1) {
    for (let col = 0; col < 4; col += 1) {
      const x = col * pas + pas / 2;
      const y = ligne * pas + pas / 2 - Math.sin(((col * pas + pas / 2) / t) * Math.PI * 4) * pas * 0.02;
      ctx.fillStyle = VERT;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = CREME;
      ctx.lineWidth = pas * 0.035;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = CREME;
      ctx.beginPath();
      ctx.arc(x, y, pas * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Écran du téléphone : discussion WhatsApp avec la boutique.
function dessinerEcran(ctx, l, h) {
  ctx.fillStyle = '#0b0d12';
  ctx.fillRect(0, 0, l, h);
  ctx.save();
  rectArrondi(ctx, 6, 6, l - 12, h - 12, 46);
  ctx.clip();
  // Fond de discussion
  ctx.fillStyle = '#EFE7DC';
  ctx.fillRect(0, 0, l, h);
  const rnd = aleatoire(7);
  ctx.fillStyle = 'rgba(4,120,87,0.06)';
  for (let i = 0; i < 160; i += 1) {
    ctx.beginPath();
    ctx.arc(rnd() * l, rnd() * h, 2 + rnd() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // En-tête
  ctx.fillStyle = VERT;
  ctx.fillRect(0, 0, l, 118);
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.arc(62, 72, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 22px ${POLICE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CM', 62, 73);
  ctx.textAlign = 'left';
  ctx.font = `bold 27px ${POLICE}`;
  ctx.fillText('Ma Boutique', 104, 62);
  ctx.font = `20px ${POLICE}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('en ligne', 104, 92);

  // Bulles
  const messages = [
    { moi: false, texte: 'Bonjour ! Le pagne wax est disponible ?' },
    { moi: true, texte: 'Oui, en 3 couleurs. Voici le lien du catalogue.' },
    { moi: false, texte: 'Je prends 2 pagnes et un sac de riz.' },
    { moi: true, texte: 'Commande reçue ✓ Orange Money ou à la livraison.' },
  ];
  let y = 150;
  const largeurBulle = l * 0.72;
  ctx.font = `23px ${POLICE}`;
  ctx.textBaseline = 'top';
  for (const m of messages) {
    const lignes = lignesCoupees(ctx, m.texte, largeurBulle - 36);
    const hauteurBulle = lignes.length * 30 + 26;
    const largeurTexte = Math.max(...lignes.map((li) => ctx.measureText(li).width));
    const lb = Math.min(largeurBulle, largeurTexte + 36);
    const x = m.moi ? l - lb - 22 : 22;
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    rectArrondi(ctx, x, y + 3, lb, hauteurBulle, 16);
    ctx.fill();
    ctx.fillStyle = m.moi ? '#D9FDD3' : '#ffffff';
    rectArrondi(ctx, x, y, lb, hauteurBulle, 16);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    lignes.forEach((li, i) => ctx.fillText(li, x + 18, y + 13 + i * 30));
    y += hauteurBulle + 20;
  }
  // Barre de saisie
  ctx.fillStyle = '#ffffff';
  rectArrondi(ctx, 20, h - 92, l - 108, 60, 30);
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.font = `21px ${POLICE}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Message', 48, h - 62);
  ctx.fillStyle = VERT;
  ctx.beginPath();
  ctx.arc(l - 54, h - 62, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(l - 66, h - 76);
  ctx.lineTo(l - 38, h - 62);
  ctx.lineTo(l - 66, h - 48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Toile de jute du sac de riz, avec l'étiquette « RIZ » centrée en u = 0,5 (face +z, voir LatheGeometry).
function dessinerToile(ctx, l, h, relief) {
  const rnd = aleatoire(relief ? 31 : 13);
  ctx.fillStyle = relief ? '#808080' : '#E6D7B5';
  ctx.fillRect(0, 0, l, h);
  // Trame : fils horizontaux et verticaux légèrement irréguliers.
  const pas = 6;
  for (let x = 0; x < l; x += pas) {
    ctx.fillStyle = relief ? `rgba(0,0,0,${0.18 + rnd() * 0.1})` : `rgba(120,90,45,${0.08 + rnd() * 0.07})`;
    ctx.fillRect(x, 0, 2, h);
  }
  for (let y = 0; y < h; y += pas) {
    ctx.fillStyle = relief ? `rgba(255,255,255,${0.15 + rnd() * 0.1})` : `rgba(255,248,230,${0.1 + rnd() * 0.08})`;
    ctx.fillRect(0, y, l, 2);
  }
  grain(ctx, l, h, rnd, relief ? 30 : 12);
  if (relief) return;

  // Étiquette imprimée, sur le ventre du sac (v ≈ 0,22 → 0,5, soit y ≈ -0,44 → 0,18 sur le profil).
  // Un texel couvre plus de hauteur que de largeur sur le sac : on écrase le dessin verticalement (× 0,74)
  // pour que les lettres gardent leurs proportions une fois enroulées.
  const ECRASEMENT = 0.74;
  const lx = l * 0.38;
  const ll = l * 0.24;
  const lh = (h * 0.28) / ECRASEMENT;
  const ly = 0;
  ctx.save();
  ctx.translate(0, h * 0.5);
  ctx.scale(1, ECRASEMENT);
  ctx.fillStyle = 'rgba(255,250,240,0.92)';
  rectArrondi(ctx, lx, ly, ll, lh, 18);
  ctx.fill();
  ctx.strokeStyle = VERT;
  ctx.lineWidth = 5;
  rectArrondi(ctx, lx + 8, ly + 8, ll - 16, lh - 16, 12);
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.fillRect(lx + 8, ly + lh * 0.62, ll - 16, lh * 0.16);
  ctx.fillStyle = VERT;
  ctx.font = `900 ${Math.round(lh * 0.4)}px ${POLICE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RIZ', l * 0.5, ly + lh * 0.34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(lh * 0.11)}px ${POLICE}`;
  ctx.fillText('PARFUMÉ · 25 KG', l * 0.5, ly + lh * 0.705);
  // Épis stylisés
  ctx.fillStyle = '#C08A2E';
  for (const cote of [-1, 1]) {
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath();
      ctx.ellipse(l * 0.5 + cote * ll * 0.38, ly + lh * (0.18 + k * 0.08), 5, 9, cote * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Étiquette d'expédition ConakryMarket avec code-barres.
function dessinerEtiquette(ctx, l, h) {
  ctx.clearRect(0, 0, l, h);
  ctx.fillStyle = '#FFFDF8';
  rectArrondi(ctx, 4, 4, l - 8, h - 8, 18);
  ctx.fill();
  grain(ctx, l, h, aleatoire(21), 6);
  ctx.fillStyle = ORANGE;
  rectArrondi(ctx, 4, 4, l - 8, 22, 10);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `900 64px ${POLICE}`;
  ctx.fillStyle = '#1f2937';
  ctx.fillText('Conakry', 34, 104);
  const lc = ctx.measureText('Conakry').width;
  ctx.fillStyle = ORANGE;
  ctx.fillText('Market', 34 + lc, 104);
  ctx.font = `600 24px ${POLICE}`;
  ctx.fillStyle = '#6b7280';
  ctx.fillText('Votre boutique en ligne · Conakry', 36, 142);
  // Code-barres
  const rnd = aleatoire(99);
  let x = 36;
  const yb = 172;
  ctx.fillStyle = '#111827';
  while (x < l - 40) {
    const largeur = 2 + Math.floor(rnd() * 3) * 2;
    ctx.fillRect(x, yb, largeur, 92);
    x += largeur + 2 + Math.floor(rnd() * 3) * 2;
  }
  ctx.font = `600 22px ${POLICE}`;
  ctx.fillStyle = '#374151';
  ctx.textAlign = 'center';
  ctx.fillText('CKY 2026 1210 0001', l / 2, 296);
}

// Tampon vert « Livré à Conakry » : double anneau, texte en arc, encre irrégulière.
function dessinerTampon(ctx, t) {
  ctx.clearRect(0, 0, t, t);
  const c = t / 2;
  ctx.strokeStyle = VERT;
  ctx.fillStyle = VERT;
  ctx.lineWidth = t * 0.035;
  ctx.beginPath();
  ctx.arc(c, c, t * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = t * 0.014;
  ctx.beginPath();
  ctx.arc(c, c, t * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  // Texte en arc
  const arc = (texte, rayon, depart, sens) => {
    ctx.font = `800 ${Math.round(t * 0.065)}px ${POLICE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pasAngle = 0.155;
    const total = pasAngle * (texte.length - 1);
    [...texte].forEach((lettre, i) => {
      const a = depart - sens * total / 2 + sens * i * pasAngle;
      ctx.save();
      ctx.translate(c + Math.cos(a) * rayon, c + Math.sin(a) * rayon);
      ctx.rotate(a + (sens > 0 ? Math.PI / 2 : -Math.PI / 2));
      ctx.fillText(lettre, 0, 0);
      ctx.restore();
    });
  };
  arc('CONAKRYMARKET', t * 0.4, -Math.PI / 2, 1);
  arc('GUINÉE', t * 0.4, Math.PI / 2, -1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(t * 0.085)}px ${POLICE}`;
  ctx.fillText('LIVRÉ À', c, c - t * 0.07);
  ctx.font = `900 ${Math.round(t * 0.11)}px ${POLICE}`;
  ctx.fillText('CONAKRY', c, c + t * 0.06);
  ctx.fillRect(c - t * 0.24, c + t * 0.155, t * 0.48, t * 0.012);
  // Encre irrégulière : on gratte de petites zones.
  const rnd = aleatoire(5);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rnd() * t, rnd() * t, rnd() * t * 0.006 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------------------------------------------------
// Scène
// ---------------------------------------------------------------------------------------------------------

/**
 * Crée la scène 3D sur le canvas fourni.
 * La taille CSS du canvas est laissée à l'appelant : redimensionner(l, h) règle seulement la résolution
 * interne (pixel ratio borné à 2) et le cadrage.
 */
export function creerSceneColis(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  // PCFSoftShadowMap a été retiré de three r187 (repli automatique avec avertissement) :
  // PCFShadowMap + shadow.radius donne l'ombre douce.
  renderer.shadowMap.type = PCFShadowMap;
  const anisotropie = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const textures = [];
  const texture = (canvasSource, { couleur = true, repetition = null } = {}) => {
    const tex = new CanvasTexture(canvasSource);
    if (couleur) tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = anisotropie;
    if (repetition) {
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.repeat.set(repetition[0], repetition[1]);
    }
    textures.push(tex);
    return tex;
  };
  const textureDessinee = (l, h, dessin, options) => {
    const [c, ctx] = nouveauCanvas(l, h);
    dessin(ctx, l, h);
    return texture(c, options);
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);

  // --- Lumières : ciel chaud + soleil de fin d'après-midi qui porte les ombres, appoint froid, contre-jour.
  scene.add(new HemisphereLight(0xfff1de, 0x6b4a2f, 0.85));
  const soleil = new DirectionalLight(0xffd9a8, 2.7);
  soleil.position.set(3.5, 8, 5);
  soleil.target.position.set(0, 1, 0);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 25 });
  soleil.shadow.camera.updateProjectionMatrix();
  soleil.shadow.radius = 5;
  soleil.shadow.bias = -0.0004;
  soleil.shadow.normalBias = 0.02;
  scene.add(soleil, soleil.target);
  const appoint = new DirectionalLight(0xbcd4ff, 0.45);
  appoint.position.set(-5, 2.5, 3);
  const contreJour = new DirectionalLight(0xffc58a, 0.7);
  contreJour.position.set(0, 4, -6);
  scene.add(appoint, contreJour);

  // --- Sol invisible qui ne garde que l'ombre.
  const sol = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.26 }));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  scene.add(sol);

  const ombre = (objet) => {
    objet.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return objet;
  };

  // --- Matériaux du carton.
  const [cKraft, ctxKraft] = nouveauCanvas(1024, 1024);
  dessinerKraft(ctxKraft, 1024, 11, false);
  const [cRelief, ctxRelief] = nouveauCanvas(512, 512);
  dessinerKraft(ctxRelief, 512, 11, true);
  const texKraft = texture(cKraft);
  const texRelief = texture(cRelief, { couleur: false });
  const kraftExt = new MeshStandardMaterial({ map: texKraft, bumpMap: texRelief, bumpScale: 0.6, roughness: 0.92 });
  const kraftInt = new MeshStandardMaterial({ map: texKraft, bumpMap: texRelief, bumpScale: 0.4, roughness: 0.95, color: 0xc9b190 });
  const tranche = new MeshStandardMaterial({ map: textureDessinee(512, 16, dessinerTranche), roughness: 1 });

  // Ordre des faces de BoxGeometry : +x, -x, +y, -y, +z, -z.
  const materiauxParoi = (faceInterieure) => {
    const m = [kraftExt, kraftExt, tranche, kraftInt, kraftExt, kraftExt];
    m[faceInterieure] = kraftInt;
    return m;
  };

  const carton = new Group();
  // Parois avant/arrière un peu plus hautes (H + E) : les grands rabats s'articulent au-dessus des petits.
  const avant = new Mesh(new BoxGeometry(W, H + E, E), materiauxParoi(5));
  avant.position.set(0, (H + E) / 2, D / 2 - E / 2);
  const arriere = new Mesh(new BoxGeometry(W, H + E, E), materiauxParoi(4));
  arriere.position.set(0, (H + E) / 2, -D / 2 + E / 2);
  const gauche = new Mesh(new BoxGeometry(E, H, D - 2 * E), materiauxParoi(0));
  gauche.position.set(-W / 2 + E / 2, H / 2, 0);
  const droite = new Mesh(new BoxGeometry(E, H, D - 2 * E), materiauxParoi(1));
  droite.position.set(W / 2 - E / 2, H / 2, 0);
  const fond = new Mesh(new BoxGeometry(W - 2 * E, E, D - 2 * E), [kraftExt, kraftExt, kraftInt, kraftExt, kraftExt, kraftExt]);
  fond.position.set(0, E / 2, 0);
  carton.add(avant, arriere, gauche, droite, fond);

  // Rabats : un pivot (Group) sur l'arête, le panneau décalé vers l'intérieur. Face +y = extérieur du carton.
  const materiauxRabat = [kraftExt, kraftExt, kraftExt, kraftInt, tranche, tranche];
  const rabat = (largeurX, longueurZ, x, y, z, decalage) => {
    const pivot = new Group();
    pivot.position.set(x, y, z);
    const panneau = new Mesh(new BoxGeometry(largeurX, E, longueurZ), materiauxRabat);
    panneau.position.set(decalage.x, E / 2, decalage.z);
    pivot.add(panneau);
    carton.add(pivot);
    return pivot;
  };
  const LG = LONGUEUR_GRAND_RABAT;
  const LP = LONGUEUR_PETIT_RABAT;
  // Ordre = celui de etatColis().rabats : [avant, arrière, gauche, droite].
  const rabats = [
    rabat(W - 0.02, LG, 0, H + E, D / 2, { x: 0, z: -LG / 2 }),
    rabat(W - 0.02, LG, 0, H + E, -D / 2, { x: 0, z: LG / 2 }),
    rabat(LP, D - 2 * E - 0.01, -W / 2, H, 0, { x: LP / 2, z: 0 }),
    rabat(LP, D - 2 * E - 0.01, W / 2, H, 0, { x: -LP / 2, z: 0 }),
  ];
  // Angle d'un rabat selon r ∈ [0, 1] (0 = ouvert penché dehors, 1 = fermé à plat). Signes vérifiés :
  // avant, rotation +x : le panneau (vers -z) se relève puis part vers +z ; arrière symétrique ;
  // gauche, rotation +z : le panneau (vers +x) se relève puis part vers -x ; droite symétrique.
  const poserRabats = (valeurs) => {
    const a = valeurs.map((r) => (1 - r) * ANGLE_OUVERT);
    rabats[0].rotation.x = a[0];
    rabats[1].rotation.x = -a[1];
    rabats[2].rotation.z = a[2];
    rabats[3].rotation.z = -a[3];
  };

  const DESSUS = H + 2 * E; // dessus des grands rabats fermés

  // Adhésif : bande brune brillante, translucide, déroulée de gauche à droite (scale.x), avec ses retombées.
  const matAdhesif = new MeshStandardMaterial({ color: 0xa8743a, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.82 });
  const LARGEUR_ADHESIF = 0.42;
  const geoBande = new BoxGeometry(1, 0.006, LARGEUR_ADHESIF);
  geoBande.translate(0.5, 0, 0);
  const bande = new Mesh(geoBande, matAdhesif);
  bande.position.set(-W / 2 - 0.006, DESSUS + 0.003, 0);
  const geoRetombee = new BoxGeometry(0.006, 1, LARGEUR_ADHESIF);
  geoRetombee.translate(0, -0.5, 0);
  const RETOMBEE = 0.38;
  const retombeeG = new Mesh(geoRetombee, matAdhesif);
  retombeeG.position.set(-W / 2 - 0.006, DESSUS + 0.006, 0);
  const retombeeD = new Mesh(geoRetombee, matAdhesif);
  retombeeD.position.set(W / 2 + 0.006, DESSUS + 0.006, 0);
  carton.add(bande, retombeeG, retombeeD);

  // Étiquette et tampon posés sur le grand rabat avant (z > 0, côté caméra), hors de l'adhésif.
  const matEtiquette = new MeshStandardMaterial({
    map: textureDessinee(560, 320, dessinerEtiquette),
    roughness: 0.75,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const etiquette = new Mesh(new PlaneGeometry(1.12, 0.64), matEtiquette);
  const POSE_ETIQUETTE = { x: -0.58, z: 0.64 };
  etiquette.rotation.set(-Math.PI / 2, 0, 0.04);
  etiquette.receiveShadow = true;
  const matTampon = new MeshStandardMaterial({
    map: textureDessinee(512, 512, (ctx, t) => dessinerTampon(ctx, t)),
    roughness: 0.9,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const tampon = new Mesh(new PlaneGeometry(0.74, 0.74), matTampon);
  const POSE_TAMPON = { x: 0.66, z: 0.62 };
  tampon.rotation.set(-Math.PI / 2, 0, -0.22);
  carton.add(etiquette, tampon);

  ombre(carton);
  // Les éléments fins posés à plat ne projettent pas d'ombre (évite l'acné d'ombre sur le dessus).
  for (const m of [bande, retombeeG, retombeeD, etiquette, tampon]) m.castShadow = false;
  scene.add(carton);

  // --- Produits ---------------------------------------------------------------------------------------

  // Pagnes : trois tissus pliés empilés (plaque + pli arrondi à l'avant), un motif wax chacun.
  const pagnes = new Group();
  const motifs = [dessinerWax1, dessinerWax2, dessinerWax3];
  const geoPli = new BoxGeometry(1.0, 0.13, 0.66);
  const geoRoule = new CylinderGeometry(0.065, 0.065, 1.0, 20);
  [-0.195, -0.06, 0.075].forEach((y, i) => {
    const tissu = new MeshStandardMaterial({
      map: textureDessinee(512, 512, (ctx, t) => motifs[i](ctx, t), { repetition: [1.4, 1] }),
      roughness: 0.82,
    });
    const couche = new Group();
    const plaque = new Mesh(geoPli, tissu);
    const roule = new Mesh(geoRoule, tissu);
    roule.rotation.z = Math.PI / 2;
    roule.position.z = 0.33;
    couche.add(plaque, roule);
    couche.position.set([0.01, -0.03, 0.02][i], y, [-0.01, 0.015, 0][i]);
    couche.rotation.y = [0.04, -0.05, 0.03][i];
    pagnes.add(couche);
  });

  // Téléphone : coque arrondie sombre, écran lumineux (discussion), bloc photo au dos.
  const telephone = new Group();
  const forme = new Shape();
  const [lt, ht, rt] = [0.56, 1.12, 0.09];
  forme.moveTo(-lt / 2 + rt, -ht / 2);
  forme.lineTo(lt / 2 - rt, -ht / 2);
  forme.quadraticCurveTo(lt / 2, -ht / 2, lt / 2, -ht / 2 + rt);
  forme.lineTo(lt / 2, ht / 2 - rt);
  forme.quadraticCurveTo(lt / 2, ht / 2, lt / 2 - rt, ht / 2);
  forme.lineTo(-lt / 2 + rt, ht / 2);
  forme.quadraticCurveTo(-lt / 2, ht / 2, -lt / 2, ht / 2 - rt);
  forme.lineTo(-lt / 2, -ht / 2 + rt);
  forme.quadraticCurveTo(-lt / 2, -ht / 2, -lt / 2 + rt, -ht / 2);
  const geoCoque = new ExtrudeGeometry(forme, {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 3, curveSegments: 10,
  });
  geoCoque.center();
  const coque = new Mesh(geoCoque, new MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.32, metalness: 0.25 }));
  const texEcran = textureDessinee(384, 800, dessinerEcran);
  const ecran = new Mesh(
    new PlaneGeometry(0.5, 1.04),
    new MeshStandardMaterial({ map: texEcran, emissiveMap: texEcran, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }),
  );
  ecran.position.z = 0.0445;
  const photo = new Mesh(new CylinderGeometry(0.05, 0.05, 0.02, 20), new MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.2, metalness: 0.6 }));
  photo.rotation.x = Math.PI / 2;
  photo.position.set(0.15, 0.42, -0.048);
  const corpsTel = new Group();
  corpsTel.add(coque, ecran, photo);
  corpsTel.rotation.x = -0.12; // écran légèrement tourné vers le haut, vers la caméra en plongée
  telephone.add(corpsTel);

  // Sac de riz : profil tourné (bas plat, ventre rebondi, col serré, toupet), écrasé en profondeur.
  const riz = new Group();
  const profil = [
    [0.0, -0.6], [0.34, -0.6], [0.44, -0.56], [0.5, -0.42], [0.52, -0.18], [0.5, 0.08], [0.45, 0.28],
    [0.34, 0.43], [0.2, 0.52], [0.13, 0.56], [0.17, 0.61], [0.2, 0.66], [0.15, 0.685], [0.0, 0.67],
  ].map(([r, y]) => new Vector2(r, y));
  // phiStart = -π : le milieu de la texture (u = 0,5) tombe sur la face +z, là où est l'étiquette.
  const geoSac = new LatheGeometry(profil, 56, -Math.PI, Math.PI * 2);
  const texToile = textureDessinee(1024, 512, (ctx, l, h) => dessinerToile(ctx, l, h, false));
  const texToileRelief = textureDessinee(512, 256, (ctx, l, h) => dessinerToile(ctx, l, h, true), { couleur: false });
  const sac = new Mesh(geoSac, new MeshStandardMaterial({ map: texToile, bumpMap: texToileRelief, bumpScale: 0.8, roughness: 0.96 }));
  const lien = new Mesh(new TorusGeometry(0.14, 0.025, 10, 28), new MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 }));
  lien.rotation.x = Math.PI / 2;
  lien.position.y = 0.56;
  const corpsRiz = new Group();
  corpsRiz.add(sac, lien);
  corpsRiz.scale.z = 0.72;
  riz.add(corpsRiz);

  const produits = { pagnes, telephone, riz };
  for (const objet of Object.values(produits)) scene.add(ombre(objet));
  const ordreProduits = ['pagnes', 'telephone', 'riz'];

  // --- Cadrage --------------------------------------------------------------------------------------
  //
  // Distance d entre la caméra et le point visé (orbite) pour que le carton occupe la fraction voulue :
  //   hauteur visible à la distance d = 2·d·tan(fov/2)    largeur visible = hauteur visible × aspect
  //   dHauteur = (hauteurVisee / fractionHauteur) / (2·tan(fov/2))
  //   dLargeur = (largeurVisee / fractionLargeur) / (2·tan(fov/2)·aspect)
  //   dCarton  = max(dHauteur, dLargeur)
  //   dEclate  = (largeurEclate / fractionLargeurEclate) / (2·tan(fov/2)·aspect)
  // Ordres de grandeur (fov 35°, tan = 0,315) :
  //   1280×800 (aspect 1,6) : dHauteur ≈ 7,5, dLargeur ≈ 4,1 → dCarton ≈ 7,5 : le carton fait ~50 % de la hauteur.
  //   375×812 (aspect 0,46) : dLargeur ≈ 14,4 → dCarton ≈ 14,4 : la largeur limite, le carton fait ~26 %
  //   de la hauteur et ~80 % de la largeur (impossible d'avoir la moitié de la hauteur sans déborder).
  // Deux correctifs s'y ajoutent dans poserCamera (écrans larges seulement, jamais en portrait) : un plancher
  // de distance pendant la plongée de fin de course, et l'ouverture (recul + point visé plus haut) tant que
  // le titre est affiché.
  // Pendant l'éclaté, etatColis().camera.distance (> 1) fait reculer ; on garantit en plus que les produits
  // écartés tiennent en largeur (dEclate), surtout en portrait.
  const tanDemiFov = Math.tan((FOV * Math.PI) / 360);
  const cadre = {
    largeur: 1, hauteur: 1, dHauteur: 10, dLargeur: 10, dCarton: 10, dEclate: 10, dOuverture: 10, poidsOuverture: 0,
  };

  const cible = new Vector3();
  const poserCamera = (cam) => {
    // Un facteur < 1 (rapprochement final) ne s'applique qu'à la contrainte de hauteur : en portrait, la
    // largeur limite déjà, se rapprocher couperait le carton sur les côtés.
    let d = cam.distance >= 1
      ? cadre.dCarton * cam.distance
      : Math.max(cadre.dHauteur * cam.distance, cadre.dLargeur);
    const k = Math.min(1, Math.max(0, (cam.distance - 1) / (RECUL_ECLATE - 1)));
    if (k > 0) d = Math.max(d, cadre.dCarton + (Math.max(cadre.dEclate, cadre.dCarton) - cadre.dCarton) * k);
    // Plancher de plongée : vu d'en haut, le dessus et les rabats ouverts montent haut à l'écran.
    const plongee = H * Math.cos(cam.elevation) + (D + 1.2) * Math.sin(cam.elevation);
    d = Math.max(d, plongee / CADRAGE.fractionHauteurPlongee / (2 * tanDemiFov));
    // Ouverture (écran large) : recul et point visé plus haut, le groupe descend dans le bas du canvas.
    const w = (cam.ouverture ?? 0) * cadre.poidsOuverture;
    if (w > 0) d += (Math.max(d, cadre.dOuverture) - d) * w;
    const hauteurVisee = cam.hauteur + w * CADRAGE.ouverture.decalage * 2 * d * tanDemiFov;
    cible.set(0, hauteurVisee, 0);
    const horizontal = Math.cos(cam.elevation) * d;
    camera.position.set(
      Math.sin(cam.angle) * horizontal,
      hauteurVisee + Math.sin(cam.elevation) * d,
      Math.cos(cam.angle) * horizontal,
    );
    camera.lookAt(cible);
    camera.updateMatrixWorld();
  };

  // --- Application de l'état ------------------------------------------------------------------------

  let dernierP = 0;
  let detruit = false;

  const appliquer = (etat) => {
    for (const pr of etat.produits) {
      const objet = produits[pr.cle];
      objet.position.set(pr.x, pr.y, pr.z);
      objet.rotation.set(pr.rotX, pr.rotY, pr.rotZ);
      objet.scale.setScalar(pr.echelle);
    }
    poserRabats(etat.rabats);

    const a = etat.adhesif;
    bande.visible = a > 0;
    bande.scale.x = Math.max(0.001, a) * (W + 0.012);
    retombeeG.visible = a > 0;
    retombeeG.scale.y = Math.max(0.001, Math.min(1, a / 0.15)) * RETOMBEE;
    retombeeD.visible = a > 0.85;
    retombeeD.scale.y = Math.max(0.001, Math.min(1, (a - 0.85) / 0.15)) * RETOMBEE;

    // L'étiquette descend en se posant ; le tampon « frappe » (grand puis à sa taille).
    const e = etat.etiquette;
    etiquette.visible = e > 0;
    matEtiquette.opacity = e;
    etiquette.position.set(POSE_ETIQUETTE.x, DESSUS + 0.004 + (1 - e) ** 2 * 0.35, POSE_ETIQUETTE.z);
    etiquette.scale.setScalar(1 + (1 - e) * 0.12);
    const t = etat.tampon;
    tampon.visible = t > 0;
    matTampon.opacity = t * 0.92;
    tampon.position.set(POSE_TAMPON.x, DESSUS + 0.006 + (1 - t) ** 2 * 0.25, POSE_TAMPON.z);
    tampon.scale.setScalar(1 + (1 - t) ** 2 * 0.5);

    poserCamera(etat.camera);
  };

  const maj = (p) => {
    if (detruit) return;
    dernierP = p;
    appliquer(etatColis(p));
    renderer.render(scene, camera);
  };

  const redimensionner = (largeur, hauteur) => {
    if (detruit) return;
    const l = Math.max(1, largeur);
    const h = Math.max(1, hauteur);
    cadre.largeur = l;
    cadre.hauteur = h;
    renderer.setSize(l, h, false);
    const aspect = l / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const dHauteur = CADRAGE.hauteurVisee / CADRAGE.fractionHauteur / (2 * tanDemiFov);
    const dLargeur = CADRAGE.largeurVisee / CADRAGE.fractionLargeur / (2 * tanDemiFov * aspect);
    Object.assign(cadre, { dHauteur, dLargeur, dCarton: Math.max(dHauteur, dLargeur) });
    cadre.dEclate = CADRAGE.largeurEclate / CADRAGE.fractionLargeurEclate / (2 * tanDemiFov * aspect);
    const O = CADRAGE.ouverture;
    cadre.poidsOuverture = Math.min(1, Math.max(0, (aspect - O.aspectDebut) / (O.aspectPlein - O.aspectDebut)));
    cadre.dOuverture = O.hauteurGroupe / O.fractionLibre / (2 * tanDemiFov);
    maj(dernierP);
  };

  const projete = new Vector3();
  const positionsEcran = () => ordreProduits.map((cle) => {
    projete.copy(produits[cle].position).project(camera);
    return {
      x: ((projete.x + 1) / 2) * cadre.largeur,
      y: ((1 - projete.y) / 2) * cadre.hauteur,
    };
  });

  const detruire = () => {
    if (detruit) return;
    detruit = true;
    const geometries = new Set();
    const materiaux = new Set();
    scene.traverse((o) => {
      if (o.geometry) geometries.add(o.geometry);
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => materiaux.add(m));
    });
    geometries.forEach((g) => g.dispose());
    materiaux.forEach((m) => m.dispose());
    textures.forEach((tex) => tex.dispose());
    soleil.shadow.map?.dispose();
    scene.clear();
    // Pas de forceContextLoss : le même canvas peut être réutilisé (double montage de React en mode strict).
    renderer.dispose();
  };

  redimensionner(canvas.clientWidth || canvas.width || 300, canvas.clientHeight || canvas.height || 150);

  return { maj, redimensionner, positionsEcran, detruire };
}
