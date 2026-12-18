// Diagrammes de la documentation : sources SVG (modifiables) dans ../diagrammes/*.svg, rendus PNG dans ../images/diagrammes/.
// Usage : node diagrammes.cjs
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const SRC = path.join(__dirname, '..', 'diagrammes');
const PNG = path.join(__dirname, '..', 'images', 'diagrammes');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const C = { orange: '#EA580C', orangeClair: '#FFF1E8', encre: '#1C1917', gris: '#57534E', trait: '#A8A29E', fond: '#FAFAF9', bleu: '#1D4ED8', bleuClair: '#EFF6FF', vert: '#15803D', vertClair: '#F0FDF4', rouge: '#B91C1C', rougeClair: '#FEF2F2', violet: '#6D28D9', violetClair: '#F5F3FF' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Boîte : { x, y, w, h, titre, lignes[], couleur, fond, mono }
function boite({ x, y, w, h, titre, lignes = [], couleur = C.encre, fond = '#fff', mono = false, tailleTitre = 15, entete = false }) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fond}" stroke="${couleur}" stroke-width="1.6"/>`;
  let ty = y + 24;
  if (entete) {
    s += `<path d="M${x} ${y + 10} a10 10 0 0 1 10 -10 h${w - 20} a10 10 0 0 1 10 10 v20 h-${w} z" fill="${couleur}"/>`;
    s += `<text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-size="${tailleTitre}" font-weight="700" fill="#fff">${esc(titre)}</text>`;
    ty = y + 50;
  } else if (titre) {
    s += `<text x="${x + w / 2}" y="${ty}" text-anchor="middle" font-size="${tailleTitre}" font-weight="700" fill="${couleur}">${esc(titre)}</text>`;
    ty += 22;
  }
  for (const l of lignes) {
    const centre = !entete;
    s += `<text x="${centre ? x + w / 2 : x + 12}" y="${ty}" ${centre ? 'text-anchor="middle"' : ''} font-size="12.5" fill="${C.gris}" ${mono ? 'font-family="Consolas, monospace"' : ''}>${esc(l)}</text>`;
    ty += 18;
  }
  return s;
}
// Flèche polyligne : points [[x,y],...], libellé facultatif au milieu du premier segment.
function fleche(points, { libelle, couleur = C.gris, pointille = false, double = false, decal = [0, -6] } = {}) {
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  let s = `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="1.6" ${pointille ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#pointe)" ${double ? 'marker-start="url(#pointeDebut)"' : ''}/>`;
  if (libelle) {
    const [a, b] = points.length > 2 ? [points[1], points[2]] : [points[0], points[1]];
    const mx = (a[0] + b[0]) / 2 + decal[0]; const my = (a[1] + b[1]) / 2 + decal[1];
    const lignes = Array.isArray(libelle) ? libelle : [libelle];
    lignes.forEach((l, i) => { s += `<text x="${mx}" y="${my + i * 15}" text-anchor="middle" font-size="12" fill="${C.encre}" paint-order="stroke" stroke="#fff" stroke-width="4">${esc(l)}</text>`; });
  }
  return s;
}
const texte = (x, y, t, { taille = 13, poids = 400, couleur = C.gris, ancre = 'start' } = {}) => `<text x="${x}" y="${y}" font-size="${taille}" font-weight="${poids}" fill="${couleur}" text-anchor="${ancre}">${esc(t)}</text>`;
const zone = (x, y, w, h, titre, couleur) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="none" stroke="${couleur}" stroke-width="1.4" stroke-dasharray="7 5"/>` + texte(x + 14, y + 22, titre, { taille: 13, poids: 700, couleur });

function svg(w, h, contenu) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Segoe UI, Arial, sans-serif">
<defs><marker id="pointe" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${C.gris}"/></marker>
<marker id="pointeDebut" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M10 0 L0 5 L10 10 z" fill="${C.gris}"/></marker></defs>
<rect width="100%" height="100%" fill="#fff"/>${contenu}</svg>`;
}

const D = {};

// 1. Architecture globale
D['architecture-globale'] = svg(1100, 620, [
  zone(20, 20, 250, 580, 'Utilisateurs', C.gris),
  boite({ x: 40, y: 70, w: 210, h: 92, titre: 'Acheteur', lignes: ['navigateur mobile', 'lien /b/<slug> reçu', 'sans compte'], couleur: C.encre }),
  boite({ x: 40, y: 250, w: 210, h: 92, titre: 'Marchand', lignes: ['compte + boutique', 'espace /dashboard'], couleur: C.encre }),
  boite({ x: 40, y: 430, w: 210, h: 92, titre: 'Administrateur', lignes: ['espace /admin', 'double authentification'], couleur: C.encre }),
  zone(310, 20, 470, 580, 'Render (service web Node 20, région Francfort)', C.orange),
  boite({ x: 340, y: 70, w: 410, h: 110, titre: 'Frontend React 18 (SPA construite par Vite)', lignes: ['conakrymarket-frontend/dist servi en statique', 'React Router 7 · Redux Toolkit · Tailwind 3', 'PWA : manifest + service worker'], couleur: C.orange, fond: C.orangeClair }),
  boite({ x: 340, y: 225, w: 410, h: 150, titre: 'API REST Express 4 (conakrymarket-backend)', lignes: ['/api/public · /api/auth · /api/vitrine', '/api/marchand · /api/admin', 'Helmet (CSP) · CORS · limiteurs de débit · Zod', 'JWT HS256 · reçus PDF (pdfkit)', 'Aperçu Open Graph de /b/<slug>'], couleur: C.orange, fond: '#fff' }),
  boite({ x: 340, y: 420, w: 410, h: 110, titre: 'Tâches planifiées (même processus)', lignes: ['chaque heure : statuts d\'abonnement, expiration', 'des commandes, purges · chaque minute : envoi', 'des notifications (verrous en base)'], couleur: C.orange, fond: '#fff' }),
  zone(820, 20, 260, 580, 'Services externes', C.bleu),
  boite({ x: 840, y: 70, w: 220, h: 110, titre: 'Supabase', lignes: ['PostgreSQL 16', 'Prisma 6 · RLS par boutique', 'pooler (6543) / session (5432)'], couleur: C.bleu, fond: C.bleuClair }),
  boite({ x: 840, y: 215, w: 220, h: 80, titre: 'Cloudinary', lignes: ['images (logos, produits)'], couleur: C.bleu, fond: C.bleuClair }),
  boite({ x: 840, y: 325, w: 220, h: 80, titre: 'Brevo', lignes: ['emails transactionnels'], couleur: C.bleu, fond: C.bleuClair }),
  boite({ x: 840, y: 435, w: 220, h: 80, titre: 'CallMeBot', lignes: ['alertes WhatsApp de l\'admin'], couleur: C.bleu, fond: C.bleuClair }),
  fleche([[250, 116], [340, 116]], { libelle: 'HTTPS' }),
  fleche([[250, 296], [340, 296]], { libelle: 'HTTPS' }),
  fleche([[250, 476], [300, 476], [300, 330], [340, 330]]),
  fleche([[545, 180], [545, 225]], { libelle: 'appels /api (JSON)', decal: [70, 4] }),
  fleche([[750, 260], [840, 140]], { libelle: 'SQL' }),
  fleche([[750, 300], [840, 255]]),
  fleche([[750, 470], [800, 470], [800, 365], [840, 365]]),
  fleche([[750, 500], [810, 500], [810, 475], [840, 475]]),
  texte(550, 585, 'Un seul service sert l\'API et le frontend construit (blueprint render.yaml).', { ancre: 'middle', taille: 12 }),
].join(''));

// 2. Multi-boutiques et RLS
D['isolation-multi-boutiques'] = svg(1100, 560, [
  boite({ x: 30, y: 40, w: 300, h: 120, titre: 'Requête marchand', lignes: ['Authorization: Bearer <JWT>', 'protect → authorize(\'marchand\')', '→ resolveBoutiqueFromUser', '→ gardeAbonnement'], couleur: C.encre }),
  boite({ x: 30, y: 230, w: 300, h: 120, titre: 'Requête vitrine publique', lignes: ['/api/vitrine/:slug/...', 'resolveBoutiqueFromSlug', '→ gardeVitrine', '→ exigerBoutiqueDisponible'], couleur: C.encre }),
  boite({ x: 400, y: 120, w: 320, h: 150, titre: 'withBoutique(boutique.id, fn)', lignes: ['BEGIN (transaction Prisma)', "set_config('app.boutique_id', id, true)", 'SET LOCAL ROLE app_user', 'fn(tx) : requêtes de la boutique', 'COMMIT · rien ne fuit dans le pool'], couleur: C.orange, fond: C.orangeClair, mono: false }),
  boite({ x: 790, y: 40, w: 280, h: 300, titre: 'PostgreSQL (RLS)', lignes: ['Politique sur chaque table :', 'boutique_id =', "  current_setting('app.boutique_id')", '', 'produits · categories · commandes', 'commande_articles · historique', 'clients_boutique · avis', 'moyens_paiement · promotions', 'boutiques (sa propre ligne)', 'abonnements'], couleur: C.bleu, fond: C.bleuClair }),
  boite({ x: 400, y: 330, w: 320, h: 130, titre: 'prismaAdmin (hors RLS)', lignes: ['réservé aux zones autorisées :', 'auth, admin, tâches planifiées,', 'résolution de boutique, accueil public', '(contrôlé par tests/db/imports.test.js)'], couleur: C.rouge, fond: C.rougeClair }),
  fleche([[330, 100], [365, 100], [365, 170], [400, 170]]),
  fleche([[330, 290], [365, 290], [365, 220], [400, 220]]),
  fleche([[720, 195], [790, 195]], { libelle: 'rôle app_user' }),
  fleche([[720, 395], [930, 395], [930, 340]], { libelle: 'rôle propriétaire', pointille: true }),
  texte(30, 520, 'Clés étrangères composites (boutique_id, id) : un article, un avis ou une commande ne peut référencer qu\'un objet de la même boutique.', { taille: 12.5 }),
].join(''));

// 3. Modèle de données
const ent = (x, y, nom, champs, couleur = C.encre, w = 230) => boite({ x, y, w, h: 34 + champs.length * 18 + 10, titre: nom, lignes: champs, couleur, entete: true, tailleTitre: 14 });
D['modele-donnees'] = svg(1320, 900, [
  ent(30, 30, 'utilisateurs', ['id (uuid) PK', 'email (unique)', 'role : marchand | admin', 'mot_de_passe_hash', 'email_verifie_le', 'totp_* · codes_secours', 'appareils_connus[]'], C.violet),
  ent(30, 260, 'formules', ['id PK · nom (unique)', 'prix_mensuel · prix_annuel', 'max_produits (null = illimité)', 'retirer_mention · domaine_perso', 'actif · ordre · promo_*'], C.violet),
  ent(30, 470, 'reglages_plateforme', ['cle PK', 'valeur (json)'], C.violet),
  ent(30, 570, 'notifications', ['id PK · type · canal', 'destinataire_*', 'statut · tentatives', 'cle_unicite (unique)'], C.violet),
  ent(30, 740, 'echecs_connexion', ['id PK · utilisateur_id', 'type · cree_le'], C.violet),
  ent(330, 30, 'boutiques', ['id PK · slug (unique)', 'proprietaire_id FK', 'formule_id FK', 'statut : essai|active|alerte|suspendue', 'bloquee_par_admin · motif', 'date_fin_essai', 'date_fin_abonnement', 'personnalisation vitrine', 'prochain_numero_commande'], C.orange, 260),
  ent(330, 330, 'abonnements', ['id PK · boutique_id FK', 'formule_id FK · duree', 'montant · reference', 'statut : en_attente|valide|refuse', 'date_debut · date_fin', 'valide_par FK'], C.orange, 260),
  ent(330, 540, 'moyens_paiement', ['id PK · boutique_id', 'type : especes_livraison|', '  orange_money|mtn_momo', 'numero · actif'], C.orange, 260),
  ent(670, 30, 'categories', ['id PK · boutique_id', 'nom · slug · ordre', 'image_url'], C.bleu),
  ent(670, 170, 'produits', ['id PK · boutique_id', 'categorie_id FK', 'nom · slug · prix', 'prix_barre · stock (≥ 0)', 'images[] · caracteristiques', 'actif · mis_en_avant', 'note_moyenne'], C.bleu),
  ent(670, 390, 'promotions', ['id PK · boutique_id', 'titre · pourcentage (5-90)', 'portee : boutique|categorie|', '  produits · debut · fin'], C.bleu),
  ent(670, 545, 'promotion_produits', ['promotion_id + produit_id PK'], C.bleu),
  ent(1000, 30, 'clients_boutique', ['id PK · boutique_id', 'nom · telephone', '(boutique, telephone) unique', 'nb_commandes · total_achats'], C.vert, 290),
  ent(1000, 200, 'commandes', ['id PK · boutique_id', 'numero (CMD-0001…)', 'jeton_suivi (unique)', 'client_id FK · client_* (copie)', 'montant_total · mode_paiement', 'statut : nouvelle|confirmee|', '  payee|livree|annulee', 'promotion_titre · _pourcentage'], C.vert, 290),
  ent(1000, 470, 'commande_articles', ['id PK · commande_id FK', 'produit_id FK (nullable)', 'nom · prix_unitaire · prix_normal', 'quantite · sous_total'], C.vert, 290),
  ent(1000, 620, 'commande_historique', ['id PK · commande_id FK', 'statut · date · par'], C.vert, 290),
  ent(1000, 730, 'avis', ['id PK · produit_id · commande_id', 'note 1-5 · commentaire · masque', '(commande, produit) unique'], C.vert, 290),
  fleche([[260, 80], [330, 80]], { libelle: '1 — n' }),
  fleche([[260, 300], [300, 300], [300, 120], [330, 120]], { libelle: 'n — 1', decal: [0, 60] }),
  fleche([[460, 238], [460, 330]], { libelle: '1 — n', decal: [26, 0] }),
  fleche([[590, 90], [670, 70]]),
  fleche([[590, 140], [670, 230]]),
  fleche([[785, 124], [785, 170]]),
  fleche([[785, 520], [785, 545]]),
  fleche([[900, 240], [1000, 260]], { libelle: 'article', decal: [-10, -8] }),
  fleche([[1145, 136], [1145, 200]], { libelle: '1 — n', decal: [26, 0] }),
  fleche([[1145, 408], [1145, 470]]),
  fleche([[1290, 300], [1305, 300], [1305, 650], [1290, 650]]),
  fleche([[1290, 330], [1312, 330], [1312, 760], [1290, 760]]),
  texte(30, 880, 'Violet : tables de la plateforme (hors RLS) · Orange : boutique et abonnement · Bleu : catalogue · Vert : ventes. Tables orange, bleues et vertes : colonne boutique_id et RLS. Champs principaux seulement (schéma complet : prisma/schema.prisma).', { taille: 12 }),
].join(''));

// 4. Cycle de vie d'une commande
const etat = (x, y, nom, couleur, fond) => boite({ x, y, w: 150, h: 50, titre: nom, couleur, fond });
D['cycle-commande'] = svg(1100, 380, [
  etat(40, 150, 'nouvelle', C.orange, C.orangeClair),
  etat(290, 150, 'confirmee', C.bleu, C.bleuClair),
  etat(540, 150, 'payee', C.vert, C.vertClair),
  etat(790, 150, 'livree', C.vert, '#DCFCE7'),
  etat(415, 300, 'annulee', C.rouge, C.rougeClair),
  fleche([[190, 175], [290, 175]], { libelle: 'marchand' }),
  fleche([[440, 175], [540, 175]], { libelle: 'marchand' }),
  fleche([[690, 175], [790, 175]], { libelle: 'marchand' }),
  fleche([[115, 150], [115, 90], [615, 90], [615, 150]], { libelle: 'étapes sautables vers l\'avant', decal: [0, -8] }),
  fleche([[115, 200], [115, 325], [415, 325]], { libelle: ['marchand, ou automatique', 'après 72 h sans confirmation'], decal: [0, -22] }),
  fleche([[365, 200], [365, 280], [450, 300]]),
  fleche([[615, 200], [615, 280], [530, 300]]),
  texte(40, 40, 'Création par l\'acheteur (POST /api/vitrine/:slug/commandes) : stock décrémenté. Annulation : stock remis, fiche client corrigée.', { taille: 12.5 }),
  texte(790, 230, 'livree et annulee sont définitifs.', { taille: 12 }),
  texte(790, 250, 'Reçu PDF : payee ou livree.', { taille: 12 }),
  texte(790, 270, 'Avis de l\'acheteur : livree.', { taille: 12 }),
].join(''));

// 5. Cycle d'abonnement d'une boutique
D['cycle-abonnement'] = svg(1100, 430, [
  etat(40, 170, 'essai', C.bleu, C.bleuClair),
  etat(330, 170, 'active', C.vert, C.vertClair),
  etat(620, 170, 'alerte', '#B45309', '#FFFBEB'),
  etat(900, 170, 'suspendue', C.rouge, C.rougeClair),
  boite({ x: 420, y: 330, w: 270, h: 60, titre: 'bloquee_par_admin = true', lignes: ['indépendant du statut, décidé par l\'admin'], couleur: C.encre, fond: C.fond }),
  fleche([[190, 195], [330, 195]], { libelle: 'validation admin' }),
  fleche([[480, 195], [620, 195]], { libelle: 'échéance ≤ seuil (7 j)' }),
  fleche([[770, 195], [900, 195]], { libelle: 'échéance dépassée' }),
  fleche([[115, 170], [115, 90], [975, 90], [975, 170]], { libelle: 'fin de l\'essai (14 jours par défaut) sans abonnement', decal: [0, -8] }),
  fleche([[975, 220], [975, 280], [405, 280], [405, 220]], { libelle: 'renouvellement validé (réactivation)', decal: [0, 20] }),
  fleche([[695, 220], [695, 250], [430, 250], [430, 220]], { libelle: 'renouvellement validé', decal: [0, -8] }),
  texte(40, 40, 'Statut recalculé à chaque requête du marchand et chaque heure par une tâche planifiée (src/modules/boutiques/statut.js).', { taille: 12.5 }),
  texte(40, 60, 'Vitrine visible si : email du propriétaire confirmé, boutique non bloquée et statut ≠ suspendue.', { taille: 12.5 }),
].join(''));

// 6. Séquence de passage de commande
function sequence(acteurs, messages, h) {
  const w = 1100; const pas = (w - 240) / (acteurs.length - 1);
  const xs = acteurs.map((_, i) => 120 + i * pas);
  let s = acteurs.map((a, i) => boite({ x: xs[i] - 85, y: 20, w: 170, h: 46, titre: a, couleur: C.orange, fond: C.orangeClair, tailleTitre: 13.5 }) + `<line x1="${xs[i]}" y1="66" x2="${xs[i]}" y2="${h - 20}" stroke="${C.trait}" stroke-dasharray="5 5"/>`).join('');
  messages.forEach(([de, vers, t, retour], i) => {
    const y = 100 + i * 46;
    if (de === vers) {
      s += `<rect x="${xs[de] - 6}" y="${y - 14}" width="12" height="30" fill="${C.orangeClair}" stroke="${C.orange}"/>`;
      s += texte(xs[de] + 14, y + 4, t, { taille: 12, couleur: C.encre });
    } else {
      s += fleche([[xs[de], y], [xs[vers], y]], { libelle: t, pointille: retour, decal: [0, -7] });
    }
  });
  return svg(w, h, s);
}
D['sequence-commande'] = sequence(['Acheteur (vitrine)', 'API Express', 'PostgreSQL (RLS)', 'File de notifications'], [
  [0, 1, 'POST /api/vitrine/:slug/commandes (client, articles, mode_paiement, total_attendu)'],
  [1, 1, 'Zod · limiteur (30 / 15 min) · boutique disponible'],
  [1, 2, 'withBoutique : moyen de paiement actif ? produits visibles ?'],
  [1, 1, 'prix effectifs (promo active) · total = total_attendu ? sinon 409 PRIX_MODIFIE'],
  [1, 2, 'UPDATE produits SET stock = stock - q WHERE stock >= q (sinon 409 STOCK_INSUFFISANT)'],
  [1, 2, 'numéro CMD · fiche client (upsert) · commande + articles + historique'],
  [1, 3, 'commande.creee (marchand, et client si email) — dans la même transaction'],
  [1, 0, '201 : référence, jeton de suivi, instructions de paiement', true],
  [0, 0, 'page Confirmation · lien /b/:slug/suivi/:jeton gardé sur le téléphone'],
], 540);

// 7. Connexion admin en deux étapes
D['sequence-connexion-admin'] = sequence(['Administrateur', 'API /api/auth', 'Base de données', 'Notifications'], [
  [0, 1, 'POST /connexion (email, mot de passe)'],
  [1, 2, 'bcrypt · échec → echecs_connexion (alertes)'],
  [1, 0, 'rôle admin : jeton_2fa (5 min, clé dérivée)', true],
  [0, 1, '1re fois : POST /2fa/preparer puis /2fa/activer (QR code + code)'],
  [0, 1, 'ensuite : POST /2fa/verifier (code TOTP ou code de secours)'],
  [1, 2, 'vérifie le code, anti-rejeu (dernier pas), compteur d\'échecs'],
  [1, 3, 'nouvel appareil → alerte email / WhatsApp'],
  [1, 0, 'JWT de session (7 jours) + compte', true],
], 480);

// 8. Déploiement
D['deploiement'] = svg(1100, 420, [
  boite({ x: 30, y: 60, w: 220, h: 110, titre: 'Développeur', lignes: ['git push', 'branche refonte/multi-boutiques'], couleur: C.encre }),
  boite({ x: 310, y: 30, w: 250, h: 80, titre: 'GitHub Actions (CI)', lignes: ['tests backend (PostgreSQL 16)', 'tests + build + bundle frontend'], couleur: C.violet, fond: C.violetClair }),
  boite({ x: 310, y: 150, w: 250, h: 220, titre: 'Render — build', lignes: ['frontend : npm ci --include=dev', '  npm run build → dist/', 'backend : npm ci --include=dev', '  npx prisma generate', '  npx prisma migrate deploy', '(offre gratuite : migrations', ' à la fin du build)'], couleur: C.orange, fond: C.orangeClair }),
  boite({ x: 620, y: 150, w: 230, h: 120, titre: 'Render — exécution', lignes: ['node server.js (port PORT)', 'contrôle santé /api/health', 'tâches planifiées actives'], couleur: C.orange, fond: '#fff' }),
  boite({ x: 900, y: 150, w: 170, h: 80, titre: 'Supabase', lignes: ['migrations via DIRECT_URL'], couleur: C.bleu, fond: C.bleuClair }),
  fleche([[250, 100], [310, 70]], { libelle: 'push' }),
  fleche([[250, 130], [310, 200]], { libelle: 'déploiement auto', decal: [-10, 18] }),
  fleche([[560, 210], [620, 210]]),
  fleche([[850, 190], [900, 190]]),
  fleche([[560, 300], [985, 300], [985, 230]], { libelle: 'prisma migrate deploy', decal: [-130, 0] }),
  texte(30, 400, 'Variables sensibles saisies dans Render (sync: false) ; JWT_SECRET généré par Render. Voir docs/deploiement.md.', { taille: 12.5 }),
].join(''));

(async () => {
  fs.mkdirSync(SRC, { recursive: true });
  fs.mkdirSync(PNG, { recursive: true });
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const p = await b.newPage();
  for (const [nom, contenu] of Object.entries(D)) {
    fs.writeFileSync(path.join(SRC, `${nom}.svg`), contenu);
    const [, w, h] = contenu.match(/width="(\d+)" height="(\d+)"/);
    await p.setViewport({ width: Number(w), height: Number(h), deviceScaleFactor: 2 });
    await p.setContent(`<style>body{margin:0}</style>${contenu}`);
    await p.screenshot({ path: path.join(PNG, `${nom}.png`), clip: { x: 0, y: 0, width: Number(w), height: Number(h) } });
    console.log('diagramme', nom);
  }
  await b.close();
})();
