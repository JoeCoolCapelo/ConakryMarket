// Reçu PDF d'une commande payée ou livrée, envoyé par le vendeur à son client (spec 2026-12-18-recus-pdf).
// contenuRecu met en forme les textes (pur, testé) ; genererRecuPdf les dessine avec pdfkit.
const path = require('path');
const PDFDocument = require('pdfkit');

const LOGO_CM = path.join(__dirname, '../../../assets/logo-cm.jpg');
const COULEUR_PAR_DEFAUT = '#EA580C';
const LOGO_MAX_OCTETS = 2 * 1024 * 1024;
const LOGO_DELAI_MS = 3000;

const MOYENS = { especes_livraison: 'Espèces à la livraison', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo' };
const STATUTS = { payee: 'Payée', livree: 'Livrée' };

// « 150 000 GNF » : espace ordinaire comme séparateur de milliers (comme le site).
const prix = (n) => `${String(Number(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} GNF`;
const dateConakry = (d) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Africa/Conakry', dateStyle: 'long', timeStyle: 'short' });

function contenuRecu({ boutique, commande, emisLe }) {
  const client = commande.client || {};
  const lieu = [client.quartier, client.ville].filter(Boolean).join(', ');
  const slug = String(boutique.slug || 'boutique').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'boutique';
  return {
    nomFichier: `Recu-${commande.reference}-${slug}.pdf`,
    couleur: /^#[0-9a-f]{6}$/i.test(boutique.couleur_principale || '') ? boutique.couleur_principale : COULEUR_PAR_DEFAUT,
    boutique: { nom: boutique.nom, contact: [boutique.telephone || boutique.whatsapp, boutique.ville].filter(Boolean) },
    titre: 'Reçu de commande',
    infos: [
      ['Référence', commande.reference],
      ['Date de commande', dateConakry(commande.cree_le)],
      ["Date d'émission", dateConakry(emisLe)],
    ],
    client: [client.nom, client.telephone, lieu, client.details].filter(Boolean),
    articles: commande.articles.map((a) => ({
      nom: a.nom,
      quantite: String(a.quantite),
      prix: prix(a.prix_unitaire),
      prixNormal: a.prix_normal != null ? prix(a.prix_normal) : null,
      sousTotal: prix(a.sous_total),
    })),
    promotion: commande.promotion ? `Promo : ${commande.promotion.titre} (-${commande.promotion.pourcentage} %)` : null,
    total: prix(commande.montant_total),
    paiement: MOYENS[commande.mode_paiement] || commande.mode_paiement,
    statut: STATUTS[commande.statut] || commande.statut,
    pied: 'Propulsé par ConakryMarket',
  };
}

// Image depuis Cloudinary uniquement (jamais une adresse arbitraire côté serveur), en JPEG réduit par Cloudinary.
// Toute anomalie (adresse, délai, taille, réponse) donne null : le reçu sort alors sans cette image.
async function chargerImageCloudinary(url, transformation) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com' || !u.pathname.includes('/image/upload/')) return null;
  const cible = `https://res.cloudinary.com${u.pathname.replace('/image/upload/', `/image/upload/${transformation}/`)}`;
  try {
    const rep = await fetch(cible, { signal: AbortSignal.timeout(LOGO_DELAI_MS) });
    if (!rep.ok || Number(rep.headers.get('content-length') || 0) > LOGO_MAX_OCTETS) return null;
    const octets = Buffer.from(await rep.arrayBuffer());
    return octets.length > 0 && octets.length <= LOGO_MAX_OCTETS ? octets : null;
  } catch {
    return null;
  }
}

const chargerLogoBoutique = (url) => chargerImageCloudinary(url, 'f_jpg,w_200,h_200,c_limit');

// Photo de chaque article (première photo du produit), dans l'ordre des articles. Au-delà de PHOTOS_MAX articles,
// pas de photo, pour que le reçu reste rapide ; téléchargements par paquets de PHOTOS_EN_PARALLELE.
const PHOTOS_MAX = 40;
const PHOTOS_EN_PARALLELE = 6;
async function chargerPhotosArticles(urls) {
  const photos = urls.map(() => null);
  const aCharger = urls.slice(0, PHOTOS_MAX);
  for (let i = 0; i < aCharger.length; i += PHOTOS_EN_PARALLELE) {
    const paquet = aCharger.slice(i, i + PHOTOS_EN_PARALLELE);
    const charges = await Promise.all(paquet.map((u) => (u ? chargerImageCloudinary(u, 'f_jpg,w_120,h_120,c_fill') : null)));
    charges.forEach((p, j) => { photos[i + j] = p; });
  }
  return photos;
}

// Les polices intégrées (Helvetica) ne connaissent que le latin occidental : tout autre caractère devient « ? ».
const texte = (s) => String(s ?? '').replace(/[^ -ÿ‘’“”–—…Œœ€]/g, '?');

// Mise en page du reçu (A4, marges 48 pt). Les textes viennent tous de contenuRecu : rien n'est recalculé ici.
const ENCRE = '#1c1917';
const DOUX = '#57534e';
const PALE = '#a8a29e';
const TRAIT = '#e7e5e4';
const FOND = '#f7f6f4';
const ORANGE_CM = '#EA580C';

function genererRecuPdf({ contenu, logoBoutique, photos = [] }) {
  return new Promise((resolve, reject) => {
    const reference = contenu.infos[0][1];
    const doc = new PDFDocument({
      size: 'A4', margin: 48, bufferPages: true,
      info: { Title: `${contenu.titre} ${reference}`, Author: texte(contenu.boutique.nom), Creator: 'ConakryMarket' },
    });
    const morceaux = [];
    doc.on('data', (m) => morceaux.push(m));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);

    const G = 48;
    const D = doc.page.width - 48;
    const L = D - G;
    const LIMITE = doc.page.height - 84; // le contenu s'arrête au-dessus du pied de page
    const libelle = (t, x, y, opts = {}) => doc.font('Helvetica-Bold').fontSize(7).fillColor(PALE)
      .text(t.toUpperCase(), x, y, { characterSpacing: 0.9, lineBreak: false, ...opts });
    const filet = (y, couleur = TRAIT, epaisseur = 0.75) => doc.moveTo(G, y).lineTo(D, y).lineWidth(epaisseur).strokeColor(couleur).stroke();

    // ── En-tête : identité de la boutique à gauche, nature du document et référence à droite. ──
    doc.rect(0, 0, doc.page.width, 5).fill(contenu.couleur);
    let y = 44;
    let xNom = G;
    if (logoBoutique) {
      doc.save(); // la découpe arrondie est toujours refermée, même si l'image est illisible
      try {
        doc.roundedRect(G, y, 54, 54, 8).clip();
        doc.image(logoBoutique, G, y, { cover: [54, 54], align: 'center', valign: 'center' });
        xNom = G + 68;
      } catch { /* image illisible : en-tête sans logo */ } finally {
        doc.restore();
      }
    }
    const largeurNom = 270 - (xNom - G);
    doc.font('Helvetica-Bold').fontSize(17).fillColor(ENCRE)
      .text(texte(contenu.boutique.nom), xNom, y + 2, { width: largeurNom, height: 44, ellipsis: true, lineGap: 1 });
    doc.font('Helvetica').fontSize(9).fillColor(DOUX);
    contenu.boutique.contact.forEach((l) => doc.text(texte(l), xNom, doc.y + 3, { width: largeurNom, lineBreak: false, ellipsis: true }));
    const basGauche = Math.max(doc.y, logoBoutique && xNom > G ? y + 54 : 0);

    const X_DROITE = D - 210;
    doc.image(LOGO_CM, D - 13, y, { width: 13, height: 13 });
    doc.font('Helvetica').fontSize(7.5).fillColor(PALE).text('ConakryMarket', X_DROITE, y + 3, { width: 191, align: 'right', lineBreak: false });
    libelle(contenu.titre, X_DROITE, y + 24, { width: 210, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(22).fillColor(ENCRE).text(texte(reference), X_DROITE, y + 36, { width: 210, align: 'right', lineBreak: false });
    y = Math.max(basGauche, y + 62) + 20;
    filet(y, ENCRE, 1);

    // ── Informations de commande : trois colonnes. ──
    y += 16;
    const colonne = L / 3;
    contenu.infos.forEach(([titre, valeur], i) => {
      libelle(titre, G + i * colonne, y);
      doc.font('Helvetica-Bold').fontSize(10).fillColor(ENCRE).text(texte(valeur), G + i * colonne, y + 13, { width: colonne - 12, lineBreak: false, ellipsis: true });
    });
    y += 42;

    // ── Client : bloc dédié sur fond clair. ──
    const [nomClient, ...detailsClient] = contenu.client;
    doc.font('Helvetica').fontSize(9);
    const hautDetails = detailsClient.reduce((h, l) => h + doc.heightOfString(texte(l), { width: L - 32 }) + 3, 0);
    const hautClient = 20 + 14 + 6 + hautDetails + 10;
    doc.roundedRect(G, y, L, hautClient, 6).fill(FOND);
    libelle('Client', G + 16, y + 12);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(ENCRE).text(texte(nomClient), G + 16, y + 25, { width: L - 32, lineBreak: false, ellipsis: true });
    let yc = y + 43;
    detailsClient.forEach((l) => {
      doc.font('Helvetica').fontSize(9).fillColor(DOUX).text(texte(l), G + 16, yc, { width: L - 32 });
      yc = doc.y + 3;
    });
    y += hautClient + 26;

    // ── Articles : tableau à colonnes fixes, en-tête répété à chaque page. ──
    const COLS = [
      { titre: 'Désignation', x: G, l: L - 290, align: 'left' },
      { titre: 'Qté', x: D - 290, l: 50, align: 'right' },
      { titre: 'Prix unitaire', x: D - 230, l: 110, align: 'right' },
      { titre: 'Sous-total', x: D - 110, l: 110, align: 'right' },
    ];
    // Photo du produit en vignette carrée à coins arrondis ; case grise si absente ou illisible.
    const PHOTO = 36;
    const DECALAGE_NOM = PHOTO + 12;
    const vignette = (photo, x, yv) => {
      doc.save();
      doc.roundedRect(x, yv, PHOTO, PHOTO, 5).clip();
      doc.rect(x, yv, PHOTO, PHOTO).fill(FOND);
      if (photo) {
        try {
          doc.image(photo, x, yv, { cover: [PHOTO, PHOTO], align: 'center', valign: 'center' });
        } catch { /* photo illisible : la case reste vide */ }
      }
      doc.restore();
      doc.roundedRect(x, yv, PHOTO, PHOTO, 5).lineWidth(0.5).strokeColor(TRAIT).stroke();
    };
    const enteteTableau = () => {
      COLS.forEach((c) => libelle(c.titre, c.x, y, { width: c.l, align: c.align }));
      y += 14;
      filet(y, ENCRE, 1);
      y += 10;
    };
    const nouvellePage = () => {
      doc.addPage();
      doc.rect(0, 0, doc.page.width, 5).fill(contenu.couleur);
      y = 44;
      doc.font('Helvetica-Bold').fontSize(9).fillColor(ENCRE).text(texte(contenu.boutique.nom), G, y, { width: L / 2, lineBreak: false, ellipsis: true });
      doc.font('Helvetica').fontSize(9).fillColor(DOUX).text(`${contenu.titre} ${reference} (suite)`, G + L / 2, y, { width: L / 2, align: 'right', lineBreak: false });
      y += 30;
    };
    enteteTableau();
    contenu.articles.forEach((a, i) => {
      doc.font('Helvetica').fontSize(9.5);
      const hautNom = doc.heightOfString(texte(a.nom), { width: COLS[0].l - DECALAGE_NOM - 8, lineGap: 1 });
      const hauteur = Math.max(hautNom, a.prixNormal ? 24 : 12, PHOTO);
      if (y + hauteur + 12 > LIMITE) {
        nouvellePage();
        enteteTableau();
      }
      vignette(photos[i], COLS[0].x, y);
      doc.font('Helvetica').fontSize(9.5).fillColor(ENCRE).text(texte(a.nom), COLS[0].x + DECALAGE_NOM, y, { width: COLS[0].l - DECALAGE_NOM - 8, lineGap: 1 });
      doc.fillColor(DOUX).text(a.quantite, COLS[1].x, y, { width: COLS[1].l, align: 'right', lineBreak: false });
      doc.text(a.prix, COLS[2].x, y, { width: COLS[2].l, align: 'right', lineBreak: false });
      if (a.prixNormal) doc.fontSize(8).fillColor(PALE).text(a.prixNormal, COLS[2].x, y + 13, { width: COLS[2].l, align: 'right', strike: true, lineBreak: false });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE).text(a.sousTotal, COLS[3].x, y, { width: COLS[3].l, align: 'right', lineBreak: false });
      y += hauteur + 10;
      filet(y - 1);
      y += 9;
    });

    // ── Paiement (gauche) et récapitulatif (droite), toujours ensemble sur la même page. ──
    const hautRecap = (contenu.promotion ? 22 : 0) + 58;
    if (y + 10 + hautRecap > LIMITE) nouvellePage();
    y += 10;
    const X_RECAP = D - 250;
    let yr = y;
    if (contenu.promotion) {
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#b91c1c').text(texte(contenu.promotion), X_RECAP, yr, { width: 250, align: 'right', lineBreak: false, ellipsis: true });
      yr += 22;
    }
    doc.roundedRect(X_RECAP, yr, 250, 58, 6).fill(ENCRE);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#d6d3d1').text('TOTAL', X_RECAP + 16, yr + 13, { characterSpacing: 1.2, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(19).fillColor('#ffffff').text(contenu.total, X_RECAP + 16, yr + 27, { width: 218, align: 'right', lineBreak: false });

    libelle('Mode de paiement', G, y + 2);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ENCRE).text(texte(contenu.paiement), G, y + 15, { width: X_RECAP - G - 20, lineBreak: false, ellipsis: true });
    libelle('Statut', G, y + 40);
    doc.font('Helvetica-Bold').fontSize(8.5);
    const largeurBadge = doc.widthOfString(texte(contenu.statut)) + 22;
    doc.roundedRect(G, y + 52, largeurBadge, 18, 9).fill('#dcfce7');
    doc.circle(G + 9, y + 61, 2.5).fill('#16a34a');
    doc.fillColor('#166534').text(texte(contenu.statut), G + 15, y + 57, { lineBreak: false });

    // ── Pied de page sur chaque page : logo CM, mention de la plateforme et numéro de page. ──
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i += 1) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0;
      const yPied = doc.page.height - 52;
      doc.moveTo(G, yPied - 12).lineTo(D, yPied - 12).lineWidth(0.75).strokeColor(TRAIT).stroke();
      doc.image(LOGO_CM, G, yPied - 3, { width: 14, height: 14 });
      doc.font('Helvetica').fontSize(8).fillColor(DOUX).text(contenu.pied, G + 20, yPied, { lineBreak: false });
      doc.fillColor(PALE).text(`Page ${i - start + 1} / ${count}`, D - 100, yPied, { width: 100, align: 'right', lineBreak: false });
    }

    doc.end();
  });
}

module.exports = { contenuRecu, chargerLogoBoutique, chargerPhotosArticles, genererRecuPdf };
