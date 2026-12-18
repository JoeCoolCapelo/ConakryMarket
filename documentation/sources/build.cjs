// Génère les documents Word à partir des fichiers de contenu.
// Usage : node build.cjs          → ../Documentation_Technique_Conakry_Market.docx et ../Guide_Utilisateur_Conakry_Market.docx
// Le PDF (et la table des matières paginée) est produit ensuite par pdf.ps1 (Microsoft Word).
const path = require('path');
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, ImageRun, Header, Footer, PageNumber, TableOfContents, PageBreak, LevelFormat,
  TabStopType, VerticalAlign, TableLayoutType,
} = require('docx');

const DOC = path.join(__dirname, '..');
const C = { orange: 'EA580C', orangeClair: 'FFF1E8', encre: '1C1917', gris: '57534E', grisClair: 'F5F5F4', trait: 'D6D3D1', bleuClair: 'EFF6FF', bleu: '1D4ED8', jauneClair: 'FFFBEB', jaune: 'B45309', vertClair: 'F0FDF4', vert: '15803D' };
const POLICE = 'Segoe UI';
const LARGEUR = 9638; // 17 cm en DXA (A4, marges de 2 cm)

// ---------- Dimensions d'image (PNG / JPEG) ----------
function dimensions(buf) {
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: 'png' };
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marque = buf[i + 1];
    const taille = buf.readUInt16BE(i + 2);
    if (marque >= 0xc0 && marque <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), type: 'jpg' };
    i += 2 + taille;
  }
  throw new Error('Dimensions illisibles');
}
const cmVersPx = (cm) => Math.round((cm / 2.54) * 96);

// ---------- Texte enrichi : **gras**, `code`, _italique_ ----------
function runs(texte, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let dernier = 0; let m;
  while ((m = re.exec(texte))) {
    if (m.index > dernier) out.push(new TextRun({ text: texte.slice(dernier, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: (base.size || 21) - 2, color: '9A3412', ...base, ...{ font: 'Consolas' } }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    dernier = m.index + t.length;
  }
  if (dernier < texte.length) out.push(new TextRun({ text: texte.slice(dernier), ...base }));
  return out;
}

const bordure = (couleur = C.trait, taille = 4) => ({ style: BorderStyle.SINGLE, size: taille, color: couleur });
const sansBordure = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

function cellule(contenu, { largeur, fond, gras = false, couleur, taille = 18, alignement } = {}) {
  const paragraphes = (Array.isArray(contenu) ? contenu : [contenu]).map((t) => new Paragraph({
    alignment: alignement,
    spacing: { before: 30, after: 30 },
    children: runs(String(t), { size: taille, bold: gras || undefined, color: couleur }),
  }));
  return new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    shading: fond ? { fill: fond, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    children: paragraphes,
  });
}

function largeurs(relatives, total = LARGEUR) {
  const somme = relatives.reduce((a, b) => a + b, 0);
  const w = relatives.map((r) => Math.floor((r / somme) * total));
  w[w.length - 1] += total - w.reduce((a, b) => a + b, 0);
  return w;
}

// ---------- Conversion des blocs ----------
function convertir(blocs, etat) {
  const out = [];
  for (const b of blocs) {
    switch (b.type) {
      case 'titre': {
        const n = etat.num;
        if (b.niveau === 1) { n[0]++; n[1] = 0; n[2] = 0; }
        if (b.niveau === 2) { n[1]++; n[2] = 0; }
        if (b.niveau === 3) n[2]++;
        const numero = n.slice(0, b.niveau).join('.');
        out.push(new Paragraph({
          heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][b.niveau - 1],
          pageBreakBefore: b.niveau === 1 && etat.premierChapitreVu,
          children: [new TextRun({ text: `${numero}${b.niveau === 1 ? '.' : ''}  ${b.texte}` })],
        }));
        if (b.niveau === 1) etat.premierChapitreVu = true;
        break;
      }
      case 'paragraphe':
        out.push(new Paragraph({ style: 'Corps', children: runs(b.texte) }));
        break;
      case 'liste':
        for (const e of b.elements) out.push(new Paragraph({ style: 'Corps', numbering: { reference: 'puces', level: 0 }, spacing: { after: 60 }, children: runs(e) }));
        break;
      case 'etapes': {
        const ref = `etapes-${etat.listes++}`;
        etat.refsEtapes.push(ref);
        for (const e of b.elements) out.push(new Paragraph({ style: 'Corps', numbering: { reference: ref, level: 0 }, spacing: { after: 60 }, children: runs(e) }));
        break;
      }
      case 'tableau': {
        const w = largeurs(b.largeurs || b.entetes.map(() => 1));
        out.push(new Table({
          width: { size: LARGEUR, type: WidthType.DXA },
          columnWidths: w,
          layout: TableLayoutType.FIXED,
          borders: { top: bordure(), bottom: bordure(), left: bordure(), right: bordure(), insideHorizontal: bordure(), insideVertical: bordure() },
          rows: [
            new TableRow({ tableHeader: true, cantSplit: true, children: b.entetes.map((e, i) => cellule(e, { largeur: w[i], fond: C.encre, gras: true, couleur: 'FFFFFF' })) }),
            ...b.lignes.map((l, k) => new TableRow({ cantSplit: true, children: l.map((c, i) => cellule(c, { largeur: w[i], fond: k % 2 ? C.grisClair : undefined })) })),
          ],
        }));
        out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
        break;
      }
      case 'image':
      case 'images': {
        const elements = b.type === 'image' ? [{ chemin: b.chemin, largeurCm: b.largeurCm }] : b.elements;
        const runsImages = [];
        elements.forEach((e, i) => {
          const buf = fs.readFileSync(path.join(DOC, e.chemin));
          const d = dimensions(buf);
          let w = cmVersPx(e.largeurCm);
          let h = Math.round((d.h / d.w) * w);
          const hMax = cmVersPx(e.hauteurMaxCm || 21);
          if (h > hMax) { w = Math.round(w * (hMax / h)); h = hMax; }
          if (i > 0) runsImages.push(new TextRun({ text: '    ' }));
          runsImages.push(new ImageRun({ data: buf, type: d.type, transformation: { width: w, height: h }, altText: { title: b.legende, description: b.legende, name: path.basename(e.chemin) } }));
        });
        out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: runsImages }));
        etat.figures++;
        out.push(new Paragraph({ style: 'Legende', children: runs(`Figure ${etat.figures} — ${b.legende}`, { italics: true, size: 17, color: C.gris }) }));
        break;
      }
      case 'code':
        b.lignes.forEach((l, i) => out.push(new Paragraph({
          shading: { fill: C.grisClair, type: ShadingType.CLEAR, color: 'auto' },
          border: { left: { style: BorderStyle.SINGLE, size: 18, color: C.orange, space: 6 } },
          spacing: { before: i === 0 ? 80 : 0, after: i === b.lignes.length - 1 ? 140 : 0, line: 260 },
          indent: { left: 120 },
          keepLines: true,
          keepNext: i < b.lignes.length - 1,
          children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17, color: C.encre })],
        })));
        break;
      case 'note': {
        const styles = {
          info: { fond: C.bleuClair, trait: C.bleu, titre: 'À savoir' },
          attention: { fond: C.jauneClair, trait: C.jaune, titre: 'Attention' },
          astuce: { fond: C.vertClair, trait: C.vert, titre: 'Conseil' },
          statut: { fond: C.orangeClair, trait: C.orange, titre: 'État de la fonctionnalité' },
        }[b.genre];
        const textes = Array.isArray(b.texte) ? b.texte : [b.texte];
        out.push(new Table({
          width: { size: LARGEUR, type: WidthType.DXA },
          columnWidths: [LARGEUR],
          borders: { top: sansBordure, bottom: sansBordure, right: sansBordure, insideHorizontal: sansBordure, insideVertical: sansBordure, left: { style: BorderStyle.SINGLE, size: 24, color: styles.trait } },
          rows: [new TableRow({ cantSplit: true, children: [new TableCell({
            width: { size: LARGEUR, type: WidthType.DXA },
            shading: { fill: styles.fond, type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 100, bottom: 100, left: 180, right: 180 },
            children: [
              new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: b.titre || styles.titre, bold: true, size: 19, color: styles.trait })] }),
              ...textes.map((t) => new Paragraph({ spacing: { after: 40 }, children: runs(t, { size: 19 }) })),
            ],
          })] })],
        }));
        out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
        break;
      }
      case 'saut':
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      default:
        throw new Error(`Bloc inconnu : ${b.type}`);
    }
  }
  return out;
}

// ---------- Couverture ----------
function couverture(meta) {
  const logo = fs.readFileSync(path.join(DOC, 'images', 'logo-cm.jpg'));
  const ld = dimensions(logo);
  const out = [
    new Paragraph({ spacing: { before: 600, after: 0 }, children: [new ImageRun({ data: logo, type: 'jpg', transformation: { width: 90, height: Math.round(90 * ld.h / ld.w) } })] }),
    new Paragraph({ spacing: { before: 120, after: 1400 }, children: [new TextRun({ text: 'ConakryMarket', bold: true, size: 30, color: C.encre }), new TextRun({ text: '  ·  plateforme e-commerce multi-boutiques', size: 22, color: C.gris })] }),
    new Paragraph({ border: { left: { style: BorderStyle.SINGLE, size: 48, color: C.orange, space: 14 } }, indent: { left: 200 }, spacing: { after: 120 }, children: [new TextRun({ text: meta.titre, bold: true, size: 64, color: C.encre })] }),
    new Paragraph({ border: { left: { style: BorderStyle.SINGLE, size: 48, color: C.orange, space: 14 } }, indent: { left: 200 }, spacing: { after: 600 }, children: [new TextRun({ text: meta.sousTitre, size: 28, color: C.gris })] }),
  ];
  if (meta.image) {
    const buf = fs.readFileSync(path.join(DOC, meta.image));
    const d = dimensions(buf);
    const w = cmVersPx(15);
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new ImageRun({ data: buf, type: d.type, transformation: { width: w, height: Math.round(w * d.h / d.w) } })] }));
  }
  const w = largeurs([1, 2]);
  out.push(new Table({
    width: { size: LARGEUR, type: WidthType.DXA },
    columnWidths: w,
    borders: { top: bordure(C.trait), bottom: bordure(C.trait), left: sansBordure, right: sansBordure, insideHorizontal: bordure(C.trait), insideVertical: sansBordure },
    rows: meta.fiche.map(([k, v]) => new TableRow({ children: [cellule(k, { largeur: w[0], gras: true, couleur: C.gris }), cellule(v, { largeur: w[1] })] })),
  }));
  out.push(new Paragraph({ children: [new PageBreak()] }));
  return out;
}

// ---------- Document ----------
async function construire(fichierContenu, sortie) {
  const meta = require(path.join(__dirname, fichierContenu));
  const etat = { num: [0, 0, 0], figures: 0, listes: 0, refsEtapes: [], premierChapitreVu: false };
  const corps = convertir(meta.blocs, etat);

  const doc = new Document({
    creator: 'ConakryMarket',
    title: `${meta.titre} — ConakryMarket`,
    description: meta.sousTitre,
    styles: {
      default: { document: { run: { font: POLICE, size: 21, color: C.encre } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: POLICE, size: 34, bold: true, color: C.encre }, paragraph: { spacing: { before: 120, after: 240 }, keepNext: true, keepLines: true, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.orange, space: 6 } } } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: POLICE, size: 26, bold: true, color: C.orange }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: POLICE, size: 22, bold: true, color: C.encre }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, keepLines: true, outlineLevel: 2 } },
        { id: 'Corps', name: 'Corps', basedOn: 'Normal', run: { font: POLICE, size: 21 }, paragraph: { spacing: { after: 120, line: 288 } } },
        { id: 'Legende', name: 'Légende', basedOn: 'Normal', run: { font: POLICE, size: 17, italics: true, color: C.gris }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 0, after: 240 } } },
      ],
    },
    numbering: {
      config: [
        { reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 } }, run: { color: C.orange } } }] },
        ...etat.refsEtapes.map((reference) => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 320 } }, run: { bold: true, color: C.orange } } }] })),
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        children: couverture(meta),
      },
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1134, right: 1134, header: 600, footer: 600 }, pageNumbers: { start: 1 } } },
        headers: { default: new Header({ children: [new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: C.trait, space: 4 } },
          tabStops: [{ type: TabStopType.RIGHT, position: LARGEUR }],
          children: [new TextRun({ text: 'ConakryMarket', bold: true, size: 16, color: C.orange }), new TextRun({ text: `  ·  ${meta.titre}`, size: 16, color: C.gris }), new TextRun({ text: `\tVersion ${meta.version}`, size: 16, color: C.gris })],
        })] }) },
        footers: { default: new Footer({ children: [new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: LARGEUR }],
          children: [new TextRun({ text: meta.pied, size: 15, color: C.gris }), new TextRun({ children: ['\tPage ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 16, color: C.gris })],
        })] }) },
        children: [
          new Paragraph({ heading: undefined, spacing: { after: 240 }, children: [new TextRun({ text: 'Table des matières', bold: true, size: 34, color: C.encre })] }),
          new TableOfContents('Table des matières', { hyperlink: true, headingStyleRange: '1-2' }),
          new Paragraph({ children: [new PageBreak()] }),
          ...corps,
        ],
      },
    ],
  });
  fs.writeFileSync(path.join(DOC, sortie), await Packer.toBuffer(doc));
  console.log(`${sortie} : ${etat.num[0]} chapitres, ${etat.figures} figures`);
}

(async () => {
  const cible = process.argv[2];
  if (!cible || cible === 'technique') await construire('contenu-technique.cjs', 'Documentation_Technique_Conakry_Market.docx');
  if (!cible || cible === 'guide') await construire('contenu-guide.cjs', 'Guide_Utilisateur_Conakry_Market.docx');
})().catch((e) => { console.error(e); process.exit(1); });
