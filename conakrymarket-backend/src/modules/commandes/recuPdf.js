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
    titre: 'Reçu',
    infos: [
      ['Référence', commande.reference],
      ['Commande du', dateConakry(commande.cree_le)],
      ['Émis le', dateConakry(emisLe)],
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

// Logo de la boutique : seulement depuis Cloudinary (jamais une adresse arbitraire côté serveur), en JPEG réduit.
// Toute anomalie (adresse, délai, taille, réponse) donne null : le reçu sort alors sans logo.
async function chargerLogoBoutique(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com' || !u.pathname.includes('/image/upload/')) return null;
  const cible = `https://res.cloudinary.com${u.pathname.replace('/image/upload/', '/image/upload/f_jpg,w_200,h_200,c_limit/')}`;
  try {
    const rep = await fetch(cible, { signal: AbortSignal.timeout(LOGO_DELAI_MS) });
    if (!rep.ok || Number(rep.headers.get('content-length') || 0) > LOGO_MAX_OCTETS) return null;
    const octets = Buffer.from(await rep.arrayBuffer());
    return octets.length > 0 && octets.length <= LOGO_MAX_OCTETS ? octets : null;
  } catch {
    return null;
  }
}

// Les polices intégrées (Helvetica) ne connaissent que le latin occidental : tout autre caractère devient « ? ».
const texte = (s) => String(s ?? '').replace(/[^ -ÿ‘’“”–—…Œœ€]/g, '?');

function genererRecuPdf({ contenu, logoBoutique }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `${contenu.titre} ${contenu.infos[0][1]}`, Author: texte(contenu.boutique.nom) } });
    const morceaux = [];
    doc.on('data', (m) => morceaux.push(m));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);

    const G = 50;
    const D = doc.page.width - 50;
    const LARGEUR = D - G;
    const SOMBRE = '#1c1917';
    const GRIS = '#78716c';

    // En-tête : logo et coordonnées de la boutique à gauche, titre à droite.
    let xNom = G;
    if (logoBoutique) {
      try {
        doc.image(logoBoutique, G, 50, { fit: [56, 56] });
        xNom = G + 68;
      } catch { /* image illisible : en-tête sans logo */ }
    }
    doc.fillColor(SOMBRE).font('Helvetica-Bold').fontSize(18).text(texte(contenu.boutique.nom), xNom, 54, { width: 300 });
    doc.font('Helvetica').fontSize(10).fillColor(GRIS);
    contenu.boutique.contact.forEach((l) => doc.text(texte(l), xNom, doc.y + 2, { width: 300 }));
    doc.font('Helvetica-Bold').fontSize(26).fillColor(contenu.couleur).text(contenu.titre, G, 52, { width: LARGEUR, align: 'right' });

    // Références et dates.
    let y = 130;
    doc.moveTo(G, y).lineTo(D, y).lineWidth(1).strokeColor('#e7e5e4').stroke();
    y += 14;
    contenu.infos.forEach(([libelle, valeur]) => {
      doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(libelle, G, y, { width: 110 });
      doc.font('Helvetica-Bold').fillColor(SOMBRE).text(texte(valeur), G + 110, y, { width: 250 });
      y += 16;
    });

    // Client.
    y += 10;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(contenu.couleur).text('Client', G, y);
    y = doc.y + 4;
    contenu.client.forEach((l, i) => {
      doc.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(i === 0 ? SOMBRE : GRIS).text(texte(l), G, y, { width: LARGEUR });
      y = doc.y + 2;
    });

    // Articles.
    const COLS = [
      { titre: 'Article', x: G + 8, l: 235, align: 'left' },
      { titre: 'Qté', x: G + 250, l: 40, align: 'right' },
      { titre: 'Prix', x: G + 298, l: 95, align: 'right' },
      { titre: 'Sous-total', x: G + 395, l: 92, align: 'right' },
    ];
    y += 16;
    const entete = () => {
      doc.rect(G, y, LARGEUR, 22).fill('#f5f5f4');
      doc.font('Helvetica-Bold').fontSize(9).fillColor(GRIS);
      COLS.forEach((c) => doc.text(c.titre, c.x, y + 7, { width: c.l, align: c.align }));
      y += 28;
    };
    entete();
    contenu.articles.forEach((a) => {
      const hauteur = Math.max(doc.font('Helvetica').fontSize(10).heightOfString(texte(a.nom), { width: COLS[0].l }), a.prixNormal ? 26 : 12);
      if (y + hauteur > doc.page.height - 160) {
        doc.addPage();
        y = 50;
        entete();
      }
      doc.font('Helvetica').fontSize(10).fillColor(SOMBRE).text(texte(a.nom), COLS[0].x, y, { width: COLS[0].l });
      doc.text(a.quantite, COLS[1].x, y, { width: COLS[1].l, align: 'right' });
      doc.text(a.prix, COLS[2].x, y, { width: COLS[2].l, align: 'right' });
      if (a.prixNormal) doc.fontSize(8).fillColor(GRIS).text(a.prixNormal, COLS[2].x, y + 13, { width: COLS[2].l, align: 'right', strike: true });
      doc.font('Helvetica-Bold').fontSize(10).fillColor(SOMBRE).text(a.sousTotal, COLS[3].x, y, { width: COLS[3].l, align: 'right' });
      y += hauteur + 10;
      doc.moveTo(G, y - 5).lineTo(D, y - 5).lineWidth(0.5).strokeColor('#e7e5e4').stroke();
    });

    // Promo, total, paiement et statut.
    y += 6;
    if (contenu.promotion) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#dc2626').text(texte(contenu.promotion), G, y, { width: LARGEUR, align: 'right' });
      y = doc.y + 6;
    }
    doc.font('Helvetica-Bold').fontSize(16).fillColor(SOMBRE).text(`Total : ${contenu.total}`, G, y, { width: LARGEUR, align: 'right' });
    y = doc.y + 18;
    [['Paiement', contenu.paiement], ['Statut', contenu.statut]].forEach(([libelle, valeur]) => {
      doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(libelle, G, y, { width: 110 });
      doc.font('Helvetica-Bold').fillColor(SOMBRE).text(texte(valeur), G + 110, y, { width: 250 });
      y += 16;
    });

    // Pied de page : logo CM et mention de la plateforme, centrés en bas de la dernière page.
    doc.page.margins.bottom = 0;
    const yPied = doc.page.height - 48;
    const mention = contenu.pied;
    doc.font('Helvetica').fontSize(9);
    const largeurMention = doc.widthOfString(mention);
    const TAILLE_LOGO = 18;
    const xDebut = (doc.page.width - (TAILLE_LOGO + 6 + largeurMention)) / 2;
    doc.image(LOGO_CM, xDebut, yPied - 5, { width: TAILLE_LOGO, height: TAILLE_LOGO });
    doc.fillColor(GRIS).text(mention, xDebut + TAILLE_LOGO + 6, yPied, { lineBreak: false });

    doc.end();
  });
}

module.exports = { contenuRecu, chargerLogoBoutique, genererRecuPdf };
