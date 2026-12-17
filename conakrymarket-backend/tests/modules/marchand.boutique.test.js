const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerMoyenPaiement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;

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

const get = (auth) => request(app).get('/api/marchand/boutique').set('Authorization', auth);
const patch = (auth, body) => request(app).patch('/api/marchand/boutique').set('Authorization', auth).send(body);
const patchSlug = (auth, body) => request(app).patch('/api/marchand/boutique/slug').set('Authorization', auth).send(body);
const putMoyens = (auth, body) =>
  request(app).put('/api/marchand/boutique/moyens-paiement').set('Authorization', auth).send(body);

describe('accès au routeur marchand', () => {
  test('sans jeton → 401', async () => {
    const res = await request(app).get('/api/marchand/boutique');
    expect(res.status).toBe(401);
  });

  test('jeton admin → 403 ACCES_INTERDIT', async () => {
    const admin = await creerMarchand({ role: 'admin', totp_active_le: new Date(Date.now() - 86_400_000) });
    const res = await get(jetonMarchand(admin));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCES_INTERDIT');
  });

  test('boutique suspendue → 403 BOUTIQUE_SUSPENDUE', async () => {
    const { auth } = await marchandAvecBoutique({ statut: 'suspendue', date_fin_essai: new Date(Date.now() - JOUR_MS) });
    const res = await get(auth);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_SUSPENDUE');
  });
});

describe('GET /api/marchand/boutique', () => {
  test('renvoie boutique, lien, formule, moyens et compteurs de cette boutique', async () => {
    const formule = await prismaAdmin.formule.findUnique({ where: { nom: 'Starter' } });
    const { boutique, auth } = await marchandAvecBoutique({ formule_id: formule.id });
    const autre = await creerBoutique();
    await creerMoyenPaiement(boutique.id, { type: 'orange_money', actif: false });
    await creerMoyenPaiement(boutique.id, { type: 'especes_livraison', numero: null });
    await creerMoyenPaiement(autre.id);
    const commande = (b, numero, statut) => prismaAdmin.commande.create({
      data: {
        boutique_id: b.id, numero, jeton_suivi: `jeton-${b.id}-${numero}`, client_nom: 'C',
        client_telephone: '+224620000000', montant_total: 1000n, mode_paiement: 'especes_livraison', statut,
      },
    });
    await commande(boutique, 1, 'nouvelle');
    await commande(boutique, 2, 'nouvelle');
    await commande(boutique, 3, 'livree');
    await commande(autre, 1, 'nouvelle');

    const res = await get(auth);
    expect(res.status).toBe(200);
    expect(res.body.lien).toBe(`/b/${boutique.slug}`);
    expect(res.body.boutique).toMatchObject({ slug: boutique.slug, nom: boutique.nom, statut: 'essai' });
    expect(res.body.boutique).toHaveProperty('date_fin_essai');
    expect(res.body.boutique).toHaveProperty('date_fin_abonnement');
    expect(res.body.boutique).not.toHaveProperty('proprietaire_id');
    expect(res.body.formule.max_produits).toBe(30);
    expect(res.body.formule.nom).toBe('Starter');
    expect(res.body.moyens_paiement.map((m) => [m.type, m.actif])).toEqual([
      ['especes_livraison', true], ['orange_money', false],
    ]);
    expect(res.body.compteurs).toEqual({ commandes_nouvelles: 2, produits: 0 });
  });

  test('sans formule → formule null', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await get(auth);
    expect(res.body.formule).toBeNull();
  });
});

describe('PATCH /api/marchand/boutique', () => {
  test('met à jour, normalise et persiste ; ne touche pas les autres boutiques', async () => {
    const { boutique, auth } = await marchandAvecBoutique({ description: 'ancienne' });
    const autre = await creerBoutique({ nom: 'Autre' });
    const res = await patch(auth, { nom: 'Chez Awa', telephone: '621 23 45 67', description: '' });
    expect(res.status).toBe(200);
    expect(res.body.boutique.nom).toBe('Chez Awa');
    expect(res.body.boutique.telephone).toBe('+224621234567');
    expect(res.body.boutique.description).toBeNull();
    expect(res.body.lien).toBe(`/b/${boutique.slug}`);
    const bd = await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } });
    expect(bd).toMatchObject({ nom: 'Chez Awa', telephone: '+224621234567', description: null });
    expect((await prismaAdmin.boutique.findUnique({ where: { id: autre.id } })).nom).toBe('Autre');
  });

  test('corps vide accepté, rien ne change', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patch(auth, {});
    expect(res.status).toBe(200);
    expect(res.body.boutique.nom).toBe(boutique.nom);
  });

  test.each([{ statut: 'active' }, { slug: 'autre-slug' }, { boutique_id: '00000000-0000-4000-8000-000000000000' }])(
    'champ hors liste %p → 400 VALIDATION', async (body) => {
      const { auth } = await marchandAvecBoutique();
      const res = await patch(auth, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    });

  test.each([
    { telephone: '123' }, { couleur_principale: 'rouge' }, { nom: '' }, { logo_url: 123 },
  ])('valeur invalide %p → 400 VALIDATION', async (body) => {
    const { auth } = await marchandAvecBoutique();
    const res = await patch(auth, body);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('null efface logo et téléphone', async () => {
    const { boutique, auth } = await marchandAvecBoutique({ telephone: '+224621234567', logo_url: 'https://x.test/l.png' });
    const res = await patch(auth, { telephone: null, logo_url: null, couleur_principale: '#1A2b3C' });
    expect(res.status).toBe(200);
    const bd = await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } });
    expect(bd).toMatchObject({ telephone: null, logo_url: null, couleur_principale: '#1A2b3C' });
  });
});

describe('PATCH /api/marchand/boutique : images', () => {
  const urlDe = (id) => `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${id}/x.jpg`;

  test('logo du dossier d\'une autre boutique → 400 IMAGE_INVALIDE, rien modifié', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const autre = await marchandAvecBoutique();
    const res = await patch(auth, { nom: 'Nouveau nom', logo_url: urlDe(autre.boutique.id) });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_INVALIDE');
    const bd = await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } });
    expect(bd.nom).toBe(boutique.nom);
  });

  test('URL quelconque en bannière → 400 IMAGE_INVALIDE', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await patch(auth, { banniere_url: 'https://x.test/a.png' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_INVALIDE');
  });

  test('logo et bannière du dossier de la boutique → 200', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patch(auth, { logo_url: urlDe(boutique.id), banniere_url: urlDe(boutique.id) });
    expect(res.status).toBe(200);
    const bd = await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } });
    expect(bd.logo_url).toBe(urlDe(boutique.id));
  });
});

describe('PATCH /api/marchand/boutique : personnalisation de la vitrine', () => {
  const urlDe = (id, n = 'x') => `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${id}/${n}.jpg`;

  test('réseaux, email, textes de l’accueil et infos pratiques : normalisés et persistés', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patch(auth, {
      facebook_url: 'facebook.com/chezawa', instagram_url: '@chez.awa', tiktok_url: 'chezawa',
      email_contact: ' Contact@ChezAwa.GN ', titre_accueil: 'La mode de Kaloum', sous_titre_accueil: 'Wax et bazin',
      texte_bouton_accueil: 'Découvrir', cadrage_accueil: 'haut', assombrissement_accueil: 'fort',
      horaires: 'Lun–Sam 9h–19h', infos_livraison: 'Conakry : 24 h',
    });
    expect(res.status).toBe(200);
    expect(res.body.boutique).toMatchObject({
      facebook_url: 'https://facebook.com/chezawa', instagram_url: 'https://www.instagram.com/chez.awa',
      tiktok_url: 'https://www.tiktok.com/@chezawa', email_contact: 'contact@chezawa.gn',
      titre_accueil: 'La mode de Kaloum', cadrage_accueil: 'haut', assombrissement_accueil: 'fort',
    });
    const bd = await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } });
    expect(bd).toMatchObject({ horaires: 'Lun–Sam 9h–19h', infos_livraison: 'Conakry : 24 h', texte_bouton_accueil: 'Découvrir' });

    const efface = await patch(auth, { facebook_url: '', titre_accueil: null });
    expect(efface.body.boutique).toMatchObject({ facebook_url: null, titre_accueil: null, instagram_url: 'https://www.instagram.com/chez.awa' });
  });

  test.each([
    { facebook_url: 'https://pirate.gn/x' }, { instagram_url: 'javascript:alert(1)' }, { email_contact: 'pas-un-email' },
    { cadrage_accueil: 'gauche' }, { assombrissement_accueil: 'noir' }, { titre_accueil: 'x'.repeat(121) },
    { texte_bouton_accueil: 'x'.repeat(41) }, { photos_accueil: 'une' }, { photos_accueil: [''] },
  ])('valeur invalide %p → 400 VALIDATION', async (body) => {
    const { auth } = await marchandAvecBoutique();
    const res = await patch(auth, body);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
  });

  test('photos de l’accueil : la première devient la bannière ; liste vide efface les deux', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const photos = [urlDe(boutique.id, 'a'), urlDe(boutique.id, 'b')];
    const res = await patch(auth, { photos_accueil: photos });
    expect(res.status).toBe(200);
    expect(res.body.boutique).toMatchObject({ photos_accueil: photos, banniere_url: photos[0] });

    const vide = await patch(auth, { photos_accueil: [] });
    expect(vide.body.boutique).toMatchObject({ photos_accueil: [], banniere_url: null });
  });

  test('ancienne bannière seule : elle devient l’unique photo de l’accueil', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patch(auth, { banniere_url: urlDe(boutique.id) });
    expect(res.body.boutique.photos_accueil).toEqual([urlDe(boutique.id)]);
  });

  test('plus de 5 photos, doublon, ou photo d’une autre boutique → refusé', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const autre = await marchandAvecBoutique();
    const six = [1, 2, 3, 4, 5, 6].map((n) => urlDe(boutique.id, n));
    expect((await patch(auth, { photos_accueil: six })).status).toBe(400);
    expect((await patch(auth, { photos_accueil: [urlDe(boutique.id), urlDe(boutique.id)] })).status).toBe(400);
    const res = await patch(auth, { photos_accueil: [urlDe(boutique.id), urlDe(autre.boutique.id)] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_INVALIDE');
    expect((await prismaAdmin.boutique.findUnique({ where: { id: boutique.id } })).photos_accueil).toEqual([]);
  });
});

describe('PATCH /api/marchand/boutique/slug', () => {
  test('rogne, met en minuscules ; l’ancien slug disparaît de la vitrine', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patchSlug(auth, { slug: '  Ma-Boutique ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ slug: 'ma-boutique', lien: '/b/ma-boutique' });
    expect((await request(app).get(`/api/vitrine/${boutique.slug}`)).status).toBe(404);
    expect((await request(app).get('/api/vitrine/ma-boutique')).status).toBe(200);
  });

  test('slug identique → 200', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const res = await patchSlug(auth, { slug: boutique.slug });
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe(boutique.slug);
  });

  test('slug d’une autre boutique → 409 SLUG_PRIS', async () => {
    const { auth } = await marchandAvecBoutique();
    const b = await creerBoutique();
    const res = await patchSlug(auth, { slug: b.slug });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('SLUG_PRIS');
  });

  test('slug réservé → 400 SLUG_RESERVE', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await patchSlug(auth, { slug: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SLUG_RESERVE');
  });

  test.each(['a', 'ma boutique', 'a--b'])('slug invalide %p → 400 SLUG_INVALIDE', async (slug) => {
    const { auth } = await marchandAvecBoutique();
    const res = await patchSlug(auth, { slug });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SLUG_INVALIDE');
  });

  test('corps sans slug ou champ en trop → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    expect((await patchSlug(auth, {})).body.code).toBe('VALIDATION');
    expect((await patchSlug(auth, { slug: 'abc', nom: 'x' })).body.code).toBe('VALIDATION');
  });
});

describe('PUT /api/marchand/boutique/moyens-paiement', () => {
  test('remplace l’ensemble, normalise le numéro, ignore le numéro des espèces', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const autre = await creerBoutique();
    await creerMoyenPaiement(boutique.id, { type: 'mtn_momo', numero: '+224660000000' });
    await creerMoyenPaiement(autre.id);
    const res = await putMoyens(auth, {
      moyens: [
        { type: 'orange_money', numero: '00224 620 00 00 01', actif: true },
        { type: 'especes_livraison', numero: '621000000', actif: true },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.moyens_paiement.map((m) => [m.type, m.numero, m.actif])).toEqual([
      ['especes_livraison', null, true], ['orange_money', '+224620000001', true],
    ]);
    const bd = await prismaAdmin.moyenPaiement.findMany({ where: { boutique_id: boutique.id } });
    expect(bd).toHaveLength(2);
    expect(await prismaAdmin.moyenPaiement.count({ where: { boutique_id: autre.id } })).toBe(1);
  });

  test('orange_money actif sans numéro → 400', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    await creerMoyenPaiement(boutique.id);
    const res = await putMoyens(auth, { moyens: [{ type: 'orange_money', actif: true }] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION');
    expect(await prismaAdmin.moyenPaiement.count({ where: { boutique_id: boutique.id } })).toBe(1);
  });

  test('orange_money inactif sans numéro accepté', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await putMoyens(auth, { moyens: [{ type: 'orange_money', actif: false }] });
    expect(res.status).toBe(200);
    expect(res.body.moyens_paiement).toHaveLength(1);
  });

  test('type en double, liste vide, numéro invalide → 400', async () => {
    const { auth } = await marchandAvecBoutique();
    const dup = await putMoyens(auth, { moyens: [
      { type: 'especes_livraison', actif: true }, { type: 'especes_livraison', actif: false },
    ] });
    expect(dup.status).toBe(400);
    expect((await putMoyens(auth, { moyens: [] })).status).toBe(400);
    const inval = await putMoyens(auth, { moyens: [{ type: 'mtn_momo', numero: '12', actif: true }] });
    expect(inval.status).toBe(400);
    expect(inval.body.code).toBe('VALIDATION');
  });

  test('les moyens d’une autre boutique ne changent pas', async () => {
    const { auth } = await marchandAvecBoutique();
    const b = await creerBoutique();
    await creerMoyenPaiement(b.id, { numero: '+224620000000' });
    await putMoyens(auth, { moyens: [{ type: 'especes_livraison', actif: true }] });
    const restants = await prismaAdmin.moyenPaiement.findMany({ where: { boutique_id: b.id } });
    expect(restants).toHaveLength(1);
    expect(restants[0].numero).toBe('+224620000000');
  });
});
