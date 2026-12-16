const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerAbonnement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
let app;

async function poserNumero(valeur) {
  await prismaAdmin.reglagePlateforme.update({ where: { cle: 'numero_orange_money_plateforme' }, data: { valeur } });
  viderCacheReglages();
}

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  await poserNumero('+224620000099');
  app = createApp();
});
afterAll(disconnect);

async function marchandAvecBoutique(overrides = {}) {
  const user = await creerMarchand();
  const formule = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Starter' } });
  const boutique = await creerBoutique({ proprietaire_id: user.id, formule_id: formule.id, ...overrides });
  return { user, boutique, formule, auth: jetonMarchand(user) };
}

const get = (auth) => request(app).get('/api/marchand/abonnement').set('Authorization', auth);
const post = (auth, body) => request(app).post('/api/marchand/abonnement/demandes').set('Authorization', auth).send(body);
const idFormule = async (nom) => (await prismaAdmin.formule.findUniqueOrThrow({ where: { nom } })).id;
const corps = async (extra = {}) => ({ formule_id: await idFormule('Pro'), duree: 'mensuel', reference: 'OM-12345', ...extra });

describe('GET /abonnement', () => {
  test('boutique en essai : statut, formule, formules triées, aucune demande', async () => {
    const { auth, boutique } = await marchandAvecBoutique();
    const res = await get(auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      statut: 'essai', formule: { nom: 'Starter', max_produits: 30 }, demande_en_attente: null, historique: [],
      paiement: { numero_orange_money: '+224620000099' }, date_fin_abonnement: null,
    });
    expect(res.body.date_fin_essai).toBe(boutique.date_fin_essai.toISOString());
    expect(Number.isInteger(res.body.jours_restants)).toBe(true);
    expect(res.body.jours_restants).toBeGreaterThanOrEqual(13);
    expect(res.body.formules.map((f) => f.nom)).toEqual(['Starter', 'Pro']);
    expect(res.body.formules[0]).toMatchObject({ prix_mensuel: 50000, prix_annuel: 500000, max_produits: 30, retirer_mention: false });
  });

  test('formule inactive non listée ; numéro vide → null', async () => {
    const { auth } = await marchandAvecBoutique();
    await prismaAdmin.formule.update({ where: { nom: 'Pro' }, data: { actif: false } });
    await poserNumero('');
    const res = await get(auth);
    expect(res.body.formules.map((f) => f.nom)).toEqual(['Starter']);
    expect(res.body.paiement.numero_orange_money).toBeNull();
  });

  test('historique isolé par boutique, récent d’abord, et demande en attente exposée', async () => {
    const a = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    await creerAbonnement(a.boutique.id, { statut: 'valide', reference: 'ANCIEN', cree_le: new Date(Date.now() - 5 * JOUR_MS) });
    const att = await creerAbonnement(a.boutique.id, { reference: 'RECENT', duree: 'annuel' });
    await creerAbonnement(b.boutique.id, { reference: 'DE-B' });
    const res = await get(a.auth);
    expect(res.body.historique.map((h) => h.reference)).toEqual(['RECENT', 'ANCIEN']);
    expect(res.body.historique[0]).toMatchObject({ formule_nom: 'Starter', duree: 'annuel', montant: 500000, statut: 'en_attente' });
    expect(res.body.demande_en_attente).toMatchObject({
      id: att.id, formule: { nom: 'Starter' }, duree: 'annuel', montant: 500000, reference: 'RECENT',
    });
  });

  test('l’historique expose la note admin (motif de refus)', async () => {
    const a = await marchandAvecBoutique();
    await creerAbonnement(a.boutique.id, { statut: 'refuse', reference: 'REFUSEE', note: 'payé', note_admin: 'Référence introuvable' });
    const res = await get(a.auth);
    expect(res.body.historique[0]).toMatchObject({ reference: 'REFUSEE', note: 'payé', note_admin: 'Référence introuvable' });
  });

  test('jours_restants null si suspendue', async () => {
    const { auth } = await marchandAvecBoutique({ date_fin_essai: new Date(Date.now() - JOUR_MS) });
    const res = await get(auth);
    expect(res.status).toBe(200);
    expect(res.body.statut).toBe('suspendue');
    expect(res.body.jours_restants).toBeNull();
  });
});

describe('boutique suspendue ou bloquée', () => {
  test('suspendue : GET et POST demandes OK, produits → BOUTIQUE_SUSPENDUE', async () => {
    const { auth } = await marchandAvecBoutique({ statut: 'suspendue', date_fin_essai: new Date(Date.now() - JOUR_MS) });
    expect((await get(auth)).status).toBe(200);
    expect((await post(auth, await corps())).status).toBe(201);
    const p = await request(app).get('/api/marchand/produits').set('Authorization', auth);
    expect(p.status).toBe(403);
    expect(p.body.code).toBe('BOUTIQUE_SUSPENDUE');
  });

  test('bloquée : GET /abonnement → 403 BOUTIQUE_BLOQUEE', async () => {
    const { auth } = await marchandAvecBoutique({ bloquee_par_admin: true });
    const res = await get(auth);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BOUTIQUE_BLOQUEE');
    expect(res.body.message).toBe('Votre boutique a été bloquée. Contactez le support.');
    expect((await post(auth, await corps())).status).toBe(403);
  });

  test('sans jeton → 401', async () => {
    expect((await request(app).get('/api/marchand/abonnement')).status).toBe(401);
  });
});

describe('POST /abonnement/demandes', () => {
  test('mensuel Pro → 201, montant calculé côté serveur', async () => {
    const { auth, boutique } = await marchandAvecBoutique();
    const res = await post(auth, await corps({ note: ' Payé hier ' }));
    expect(res.status).toBe(201);
    expect(res.body.demande).toMatchObject({ montant: 150000, statut: 'en_attente', mode_paiement: 'orange_money', reference: 'OM-12345', duree: 'mensuel' });
    const ligne = await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: res.body.demande.id } });
    expect(ligne).toMatchObject({ boutique_id: boutique.id, montant: 150000n, note: 'Payé hier' });
  });

  test('annuel Starter → 500000', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, await corps({ formule_id: await idFormule('Starter'), duree: 'annuel' }));
    expect(res.body.demande.montant).toBe(500000);
  });

  test('montant ou champ inconnu, durée, référence, note → 400 VALIDATION', async () => {
    const { auth } = await marchandAvecBoutique();
    const mauvais = [
      await corps({ montant: 1 }), await corps({ duree: 'hebdo' }), await corps({ reference: 'ab' }),
      await corps({ reference: 'x'.repeat(101) }), await corps({ note: 'n'.repeat(501) }),
      await corps({ formule_id: 'pas-un-uuid' }),
    ];
    for (const b of mauvais) {
      const res = await post(auth, b);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION');
    }
    expect(await prismaAdmin.abonnement.count()).toBe(0);
  });

  test('formule inactive ou inconnue → 400 FORMULE_INDISPONIBLE', async () => {
    const { auth } = await marchandAvecBoutique();
    await prismaAdmin.formule.update({ where: { nom: 'Pro' }, data: { actif: false } });
    const inactive = await post(auth, await corps());
    expect(inactive.status).toBe(400);
    expect(inactive.body.code).toBe('FORMULE_INDISPONIBLE');
    const inconnue = await post(auth, await corps({ formule_id: '00000000-0000-4000-8000-000000000000' }));
    expect(inconnue.body.code).toBe('FORMULE_INDISPONIBLE');
  });

  test('numéro de plateforme vide → 503 PAIEMENT_NON_CONFIGURE', async () => {
    const { auth } = await marchandAvecBoutique();
    await poserNumero('');
    const res = await post(auth, await corps());
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('PAIEMENT_NON_CONFIGURE');
  });

  test('seconde demande en attente → 409 DEMANDE_EN_ATTENTE', async () => {
    const { auth } = await marchandAvecBoutique();
    expect((await post(auth, await corps())).status).toBe(201);
    const res = await post(auth, await corps({ reference: 'OM-AUTRE' }));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DEMANDE_EN_ATTENTE');
  });

  test('deux POST simultanés → [201, 409], une seule ligne', async () => {
    const { auth, boutique } = await marchandAvecBoutique();
    const rs = await Promise.all([post(auth, await corps()), post(auth, await corps({ reference: 'OM-SECOND' }))]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prismaAdmin.abonnement.count({ where: { boutique_id: boutique.id } })).toBe(1);
  });

  test('une demande déjà traitée n’empêche pas d’en créer une nouvelle', async () => {
    const { auth, boutique } = await marchandAvecBoutique();
    await creerAbonnement(boutique.id, { statut: 'refuse' });
    expect((await post(auth, await corps())).status).toBe(201);
  });
});

describe('promo de la plateforme sur les demandes', () => {
  test('demande créée pendant la promo : montant réduit, conservé après son expiration', async () => {
    const pro = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Pro' } });
    await prismaAdmin.formule.update({
      where: { id: pro.id },
      data: {
        prix_mensuel: 100000n, promo_pourcentage: 30, promo_libelle: 'Fêtes',
        promo_debut: new Date(Date.now() - 3600000), promo_fin: new Date(Date.now() + 3600000),
      },
    });
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, await corps());
    expect(res.status).toBe(201);
    expect(res.body.demande.montant).toBe(70000);

    await prismaAdmin.formule.update({ where: { id: pro.id }, data: { promo_fin: new Date(Date.now() - 1000) } });
    const ligne = await prismaAdmin.abonnement.findUniqueOrThrow({ where: { id: res.body.demande.id } });
    expect(ligne.montant).toBe(70000n);
  });

  test('promo expirée : montant normal', async () => {
    const pro = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Pro' } });
    await prismaAdmin.formule.update({
      where: { id: pro.id },
      data: { promo_pourcentage: 30, promo_debut: new Date(Date.now() - 7200000), promo_fin: new Date(Date.now() - 3600000) },
    });
    const { auth } = await marchandAvecBoutique();
    const res = await post(auth, await corps());
    expect(res.body.demande.montant).toBe(150000);
  });
});
