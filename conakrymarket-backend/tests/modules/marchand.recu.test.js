const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { contenuRecu, chargerLogoBoutique, chargerPhotosArticles, genererRecuPdf } = require('../../src/modules/commandes/recuPdf');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

async function marchandAvecBoutique(overrides = {}) {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id, ...overrides });
  return { user, boutique, auth: jetonMarchand(user) };
}

// Supertest : corps binaire du PDF.
const binaire = (res, cb) => {
  const morceaux = [];
  res.on('data', (m) => morceaux.push(m));
  res.on('end', () => cb(null, Buffer.concat(morceaux)));
};
const recu = (auth, id) => request(app).get(`/api/marchand/commandes/${id}/recu`).set('Authorization', auth).buffer(true).parse(binaire);

async function commandeAvecStatut(boutique, statut) {
  const p = await creerProduit(boutique.id, { nom: 'Pagne', prix: 15000n });
  const c = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 2 }] });
  await prismaAdmin.commande.update({ where: { id: c.id }, data: { statut } });
  return c;
}

describe('route du reçu', () => {
  test.each(['payee', 'livree'])('commande %s → PDF téléchargeable, nommé d\'après la référence et la boutique', async (statut) => {
    const { boutique, auth } = await marchandAvecBoutique({ nom: 'Chez Fanta & Fils', slug: 'chez-fanta' });
    const c = await commandeAvecStatut(boutique, statut);
    const res = await recu(auth, c.id);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('attachment; filename="Recu-CMD-0001-chez-fanta.pdf"');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  test.each(['nouvelle', 'confirmee', 'annulee'])('commande %s → 409 RECU_INDISPONIBLE', async (statut) => {
    const { boutique, auth } = await marchandAvecBoutique();
    const c = await commandeAvecStatut(boutique, statut);
    const res = await request(app).get(`/api/marchand/commandes/${c.id}/recu`).set('Authorization', auth);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('RECU_INDISPONIBLE');
  });

  test('commande d\'une autre boutique ou inconnue → 404', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const c = await commandeAvecStatut(b.boutique, 'payee');
    const autre = await request(app).get(`/api/marchand/commandes/${c.id}/recu`).set('Authorization', a.auth);
    expect(autre.status).toBe(404);
    const inconnue = await request(app).get('/api/marchand/commandes/00000000-0000-4000-8000-000000000000/recu').set('Authorization', a.auth);
    expect(inconnue.status).toBe(404);
  });

  test('sans connexion → 401', async () => {
    const res = await request(app).get('/api/marchand/commandes/00000000-0000-4000-8000-000000000000/recu');
    expect(res.status).toBe(401);
  });

  test('logo de boutique hors Cloudinary : le reçu sort quand même, sans logo', async () => {
    const { boutique, auth } = await marchandAvecBoutique({ logo_url: 'https://exemple.test/logo.png' });
    const c = await commandeAvecStatut(boutique, 'payee');
    const res = await recu(auth, c.id);
    expect(res.status).toBe(200);
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  });
});

describe('contenu du reçu', () => {
  const boutique = { nom: 'Chez Fanta', slug: 'chez-fanta', telephone: '+224621000001', whatsapp: null, ville: 'Conakry' };
  const commande = {
    reference: 'CMD-0012', statut: 'livree', cree_le: new Date('2026-12-01T10:05:00Z'), mode_paiement: 'orange_money',
    montant_total: 255000, promotion: { titre: 'Fêtes', pourcentage: 20 },
    client: { nom: 'Aïssatou Diallo', telephone: '+224620000000', ville: 'Conakry', quartier: 'Kaloum', details: 'Portail bleu' },
    articles: [
      { nom: 'Robe wax', quantite: 2, prix_unitaire: 120000, prix_normal: 150000, sous_total: 240000 },
      { nom: 'Foulard', quantite: 1, prix_unitaire: 15000, prix_normal: null, sous_total: 15000 },
    ],
  };
  const c = contenuRecu({ boutique, commande, emisLe: new Date('2026-12-18T09:30:00Z') });

  test('en-tête, références et dates à l\'heure de Conakry', () => {
    expect(c.nomFichier).toBe('Recu-CMD-0012-chez-fanta.pdf');
    expect(c.boutique).toEqual({ nom: 'Chez Fanta', contact: ['+224621000001', 'Conakry'] });
    expect(c.titre).toBe('Reçu de commande');
    expect(c.infos).toEqual([
      ['Référence', 'CMD-0012'],
      ['Date de commande', '1 décembre 2026 à 10:05'],
      ["Date d'émission", '18 décembre 2026 à 09:30'],
    ]);
  });

  test('client, articles (prix normal en cas de promo), promo, total, paiement et statut', () => {
    expect(c.client).toEqual(['Aïssatou Diallo', '+224620000000', 'Kaloum, Conakry', 'Portail bleu']);
    expect(c.articles).toEqual([
      { nom: 'Robe wax', quantite: '2', prix: '120 000 GNF', prixNormal: '150 000 GNF', sousTotal: '240 000 GNF' },
      { nom: 'Foulard', quantite: '1', prix: '15 000 GNF', prixNormal: null, sousTotal: '15 000 GNF' },
    ]);
    expect(c.promotion).toBe('Promo : Fêtes (-20 %)');
    expect(c.total).toBe('255 000 GNF');
    expect(c.paiement).toBe('Orange Money');
    expect(c.statut).toBe('Livrée');
    expect(c.pied).toBe('Propulsé par ConakryMarket');
  });

  test('WhatsApp à défaut de téléphone, client sans adresse, nom de fichier sûr', () => {
    const autre = contenuRecu({
      boutique: { nom: 'Été à Kaloum', slug: 'ete-a-kaloum', telephone: null, whatsapp: '+224622000000', ville: null },
      commande: { ...commande, statut: 'payee', mode_paiement: 'especes_livraison', promotion: null, client: { nom: 'Moussa', telephone: '+224623000000' } },
      emisLe: new Date('2026-12-18T09:30:00Z'),
    });
    expect(autre.boutique.contact).toEqual(['+224622000000']);
    expect(autre.client).toEqual(['Moussa', '+224623000000']);
    expect(autre.promotion).toBeNull();
    expect(autre.paiement).toBe('Espèces à la livraison');
    expect(autre.statut).toBe('Payée');
    expect(autre.nomFichier).toBe('Recu-CMD-0012-ete-a-kaloum.pdf');
  });
});

describe('mise en page du reçu', () => {
  const pages = (pdf) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  const article = (i) => ({ nom: `${i}. Ensemble boubou bazin riche brodé main, finitions dorées, taille XXL, coloris bleu nuit avec foulard assorti`, quantite: 1, prix_unitaire: 275000, prix_normal: null, sous_total: 275000 });
  const commandeDe = (n) => ({
    reference: 'CMD-0099', statut: 'payee', cree_le: new Date('2026-12-01T10:05:00Z'), mode_paiement: 'orange_money',
    montant_total: 275000 * n, promotion: null, client: { nom: 'Moussa', telephone: '+224623000000' },
    articles: Array.from({ length: n }, (_, i) => article(i + 1)),
  });
  const boutique = { nom: 'Mode Fanta', slug: 'mode-fanta', telephone: null, whatsapp: null, ville: null };
  const pdfDe = (n) => genererRecuPdf({ contenu: contenuRecu({ boutique, commande: commandeDe(n), emisLe: new Date() }), logoBoutique: null });

  test('une commande courte tient sur une page', async () => {
    expect(pages(await pdfDe(1))).toBe(1);
  });

  test('beaucoup d\'articles aux noms longs : plusieurs pages, sans erreur', async () => {
    expect(pages(await pdfDe(28))).toBeGreaterThanOrEqual(3);
  });

  test('photos des produits (et photo illisible ou absente) : le reçu sort, une case vide remplace la photo manquante', async () => {
    const jpeg = require('fs').readFileSync(require('path').join(__dirname, '../../assets/logo-cm.jpg'));
    const contenu = contenuRecu({ boutique, commande: commandeDe(3), emisLe: new Date() });
    const pdf = await genererRecuPdf({ contenu, logoBoutique: null, photos: [jpeg, null, Buffer.from('pas une image')] });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    // Logo CM du pied de page + la photo lisible : deux images dans le document.
    expect((pdf.toString('latin1').match(/\/Subtype \/Image/g) || []).length).toBeGreaterThanOrEqual(2);
  });

  test('logo de boutique illisible : le reçu sort quand même', async () => {
    const pdf = await genererRecuPdf({ contenu: contenuRecu({ boutique, commande: commandeDe(1), emisLe: new Date() }), logoBoutique: Buffer.from('pas une image') });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});

describe('photos des produits', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const reponse = () => ({ ok: true, headers: { get: () => String(jpeg.length) }, arrayBuffer: async () => jpeg.buffer.slice(jpeg.byteOffset, jpeg.byteOffset + jpeg.length) });

  test('une photo par article, dans l\'ordre ; hors Cloudinary ou absente → null sans appel réseau', async () => {
    const fetchEspion = jest.spyOn(global, 'fetch').mockImplementation(async () => reponse());
    const photos = await chargerPhotosArticles([
      'https://res.cloudinary.com/demo/image/upload/v1/robe.jpg', null, 'https://images.unsplash.com/photo-1.jpg',
      'https://res.cloudinary.com/demo/image/upload/v2/sac.png',
    ]);
    expect(photos).toEqual([jpeg, null, null, jpeg]);
    expect(fetchEspion.mock.calls.map(([u]) => u)).toEqual([
      'https://res.cloudinary.com/demo/image/upload/f_jpg,w_120,h_120,c_fill/v1/robe.jpg',
      'https://res.cloudinary.com/demo/image/upload/f_jpg,w_120,h_120,c_fill/v2/sac.png',
    ]);
    fetchEspion.mockRestore();
  });

  test('au-delà de 40 articles, les suivants n\'ont pas de photo (reçu rapide)', async () => {
    const fetchEspion = jest.spyOn(global, 'fetch').mockImplementation(async () => reponse());
    const photos = await chargerPhotosArticles(Array.from({ length: 45 }, (_, i) => `https://res.cloudinary.com/d/image/upload/v1/p${i}.jpg`));
    expect(photos).toHaveLength(45);
    expect(photos.filter(Boolean)).toHaveLength(40);
    expect(photos.slice(40)).toEqual([null, null, null, null, null]);
    expect(fetchEspion).toHaveBeenCalledTimes(40);
    fetchEspion.mockRestore();
  });
});

describe('logo de la boutique', () => {
  test.each([null, '', 'https://exemple.test/logo.png', 'http://res.cloudinary.com/x/image/upload/v1/a.png', 'https://res.cloudinary.com.pirate.test/a.png', 'pas une url'])(
    'adresse refusée sans appel réseau : %s', async (url) => {
      const fetchEspion = jest.spyOn(global, 'fetch');
      expect(await chargerLogoBoutique(url)).toBeNull();
      expect(fetchEspion).not.toHaveBeenCalled();
      fetchEspion.mockRestore();
    });

  test('Cloudinary : demandé en JPEG réduit ; une erreur réseau donne null', async () => {
    const fetchEspion = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('réseau'));
    expect(await chargerLogoBoutique('https://res.cloudinary.com/demo/image/upload/v17/boutiques/logo.png')).toBeNull();
    expect(fetchEspion.mock.calls[0][0]).toBe('https://res.cloudinary.com/demo/image/upload/f_jpg,w_200,h_200,c_limit/v17/boutiques/logo.png');
    fetchEspion.mockRestore();
  });

  test('Cloudinary : image renvoyée en Buffer ; réponse en erreur ou trop lourde → null', async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const reponse = (ok, corps, taille) => ({ ok, headers: { get: () => (taille == null ? null : String(taille)) }, arrayBuffer: async () => corps });
    const fetchEspion = jest.spyOn(global, 'fetch');
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/logo.png';
    fetchEspion.mockResolvedValueOnce(reponse(true, jpeg.buffer.slice(jpeg.byteOffset, jpeg.byteOffset + jpeg.length), jpeg.length));
    expect(await chargerLogoBoutique(url)).toEqual(jpeg);
    fetchEspion.mockResolvedValueOnce(reponse(false, new ArrayBuffer(0), 0));
    expect(await chargerLogoBoutique(url)).toBeNull();
    fetchEspion.mockResolvedValueOnce(reponse(true, new ArrayBuffer(0), 5 * 1024 * 1024));
    expect(await chargerLogoBoutique(url)).toBeNull();
    fetchEspion.mockRestore();
  });
});
