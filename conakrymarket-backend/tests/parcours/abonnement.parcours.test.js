// Parcours complet de l'abonnement, de bout en bout : essai → suspension → paiement → réactivation → alerte → blocage.
// Le temps avance en modifiant les dates via prismaAdmin ou en passant une date à recalculerStatuts ; jamais l'horloge.
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { recalculerStatuts } = require('../../src/jobs/statutsAbonnements');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerAdmin, creerBoutique, creerProduit, creerCommande, creerAbonnement } = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
let app;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  await prismaAdmin.reglagePlateforme.update({ where: { cle: 'numero_orange_money_plateforme' }, data: { valeur: '+224620000099' } });
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

const formule = (nom) => prismaAdmin.formule.findUniqueOrThrow({ where: { nom } });
const relire = (id) => prismaAdmin.boutique.findUniqueOrThrow({ where: { id } });

describe('parcours abonnement', () => {
  test('essai → suspension → demande → validation → alerte → blocage', async () => {
    const admin = await creerAdmin();
    const authAdmin = jetonMarchand(admin);

    // 1. Inscription : boutique en essai, vitrine ouverte, création de produit possible.
    const ins = await request(app).post('/api/auth/inscription').send({
      nom: 'Awa Camara', email: 'awa@mail.com', telephone: '+224620000000',
      mot_de_passe: 'motdepasse123', boutique: { nom: 'Chez Fanta' },
    });
    expect(ins.status).toBe(201);
    expect(ins.body.boutique.statut).toBe('essai');
    const slug = ins.body.boutique.slug;
    const auth = `Bearer ${ins.body.token}`;
    const boutique = await prismaAdmin.boutique.findUniqueOrThrow({ where: { slug } });
    const m = (chemin) => request(app).get(`/api/marchand${chemin}`).set('Authorization', auth);

    // Boutique cachée tant que l'adresse n'est pas confirmée ; le lien de l'email de bienvenue l'ouvre.
    expect((await request(app).get(`/api/vitrine/${slug}`)).body.en_preparation).toBe(true);
    const bienvenue = await prismaAdmin.notification.findFirstOrThrow({ where: { type: 'boutique.bienvenue' } });
    const jeton = bienvenue.contenu_html.match(/confirmer-email#([A-Za-z0-9_-]+)/)[1];
    expect((await request(app).post('/api/auth/confirmer-email').send({ jeton })).status).toBe(200);
    expect((await request(app).get(`/api/vitrine/${slug}`)).body.disponible).toBe(true);
    const creation = await request(app).post('/api/marchand/produits').set('Authorization', auth)
      .send({ nom: 'Pagne wax', prix: 15000, stock: 20 });
    expect(creation.status).toBe(201);
    const produit = { id: creation.body.produit.id, nom: 'Pagne wax', prix: 15000n };
    const commande = await creerCommande(boutique.id, { articles: [{ produit, quantite: 1 }] });

    // 2. Essai échu : toutes les routes marchand (hors /abonnement) répondent 403 BOUTIQUE_SUSPENDUE.
    await prismaAdmin.boutique.update({ where: { id: boutique.id }, data: { date_fin_essai: new Date(Date.now() - JOUR_MS) } });
    const routes = async () => [
      ...(await Promise.all(['/boutique', '/produits', '/commandes', '/categories', '/clients', '/avis', '/stats'].map(m))),
      await request(app).patch(`/api/marchand/commandes/${commande.id}/statut`).set('Authorization', auth).send({ statut: 'confirmee' }),
      await request(app).post('/api/marchand/images').set('Authorization', auth)
        .attach('image', Buffer.alloc(10, 1), { filename: 'a.png', contentType: 'image/png' }),
    ];
    for (const res of await routes()) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('BOUTIQUE_SUSPENDUE');
    }

    // 3. Même état : vitrine indisponible, commande refusée, mais le suivi d'une commande existante reste lisible.
    expect((await request(app).get(`/api/vitrine/${slug}`)).body.disponible).toBe(false);
    const cmd = await request(app).post(`/api/vitrine/${slug}/commandes`).send({
      client: { nom: 'Mariama Diallo', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu' }, mode_paiement: 'especes_livraison', total_attendu: Number(produit.prix),
      articles: [{ produit_id: produit.id, quantite: 1 }],
    });
    expect(cmd.status).toBe(403);
    expect(cmd.body.code).toBe('BOUTIQUE_INDISPONIBLE');
    expect((await request(app).get(`/api/vitrine/${slug}/suivi/${commande.jeton_suivi}`)).status).toBe(200);

    // 4. La page d'abonnement reste accessible ; le commerçant soumet sa demande.
    expect((await m('/abonnement')).status).toBe(200);
    const demande = await request(app).post('/api/marchand/abonnement/demandes').set('Authorization', auth)
      .send({ formule_id: (await formule('Starter')).id, duree: 'mensuel', reference: 'OM-12345' });
    expect(demande.status).toBe(201);

    // 5. L'admin valide : tout répond de nouveau, la vitrine est ouverte, la commande d'avant la coupure existe toujours.
    const dem = await prismaAdmin.abonnement.findFirstOrThrow({ where: { boutique_id: boutique.id, statut: 'en_attente' } });
    const val = await request(app).post(`/api/admin/abonnements/${dem.id}/valider`).set('Authorization', authAdmin).send({});
    expect(val.status).toBe(200);
    expect((await relire(boutique.id)).statut).toBe('active');
    expect((await prismaAdmin.commande.findUniqueOrThrow({ where: { id: commande.id } })).statut).toBe('nouvelle');
    expect((await request(app).get(`/api/vitrine/${slug}`)).body.disponible).toBe(true);
    const apres = await routes();
    // /images : Cloudinary n'est pas configuré en test, tout statut sauf 403 prouve que la garde laisse passer.
    apres.slice(0, -1).forEach((res) => expect(res.status).toBeLessThan(300));
    expect(apres[apres.length - 1].status).not.toBe(403);

    // 6. À 6 jours de l'échéance : le job passe la boutique en alerte, l'en-tête apparaît.
    const echeance = (await relire(boutique.id)).date_fin_abonnement;
    const { transitions } = await recalculerStatuts(new Date(echeance.getTime() - 6 * JOUR_MS));
    expect(transitions).toEqual([expect.objectContaining({ boutique_id: boutique.id, de: 'active', vers: 'alerte' })]);
    expect((await relire(boutique.id)).statut).toBe('alerte');
    // La garde recalcule avec l'heure réelle : on rapproche l'échéance de 6 jours.
    await prismaAdmin.boutique.update({ where: { id: boutique.id }, data: { date_fin_abonnement: new Date(Date.now() + 6 * JOUR_MS) } });
    const alerte = await m('/boutique');
    expect(alerte.status).toBe(200);
    expect(alerte.headers['x-abonnement-alerte']).toBeDefined();

    // 7. Blocage par l'admin : même /abonnement répond 403 BOUTIQUE_BLOQUEE, la vitrine est indisponible.
    await prismaAdmin.boutique.update({ where: { id: boutique.id }, data: { bloquee_par_admin: true } });
    for (const chemin of ['/abonnement', '/boutique', '/produits', '/commandes']) {
      const res = await m(chemin);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('BOUTIQUE_BLOQUEE');
    }
    expect((await request(app).get(`/api/vitrine/${slug}`)).body.disponible).toBe(false);
  });

  test('rétrogradation Pro → Starter : 30 produits en vitrine, 35 côté marchand dont 5 masqués', async () => {
    const admin = await creerAdmin();
    const user = await creerMarchand();
    const pro = await formule('Pro');
    const starter = await formule('Starter');
    const b = await creerBoutique({
      proprietaire_id: user.id, formule_id: pro.id, statut: 'active',
      date_fin_abonnement: new Date(Date.now() + 20 * JOUR_MS),
    });
    for (let i = 0; i < 35; i += 1) await creerProduit(b.id, { cree_le: new Date(Date.now() - (100 - i) * 1000) });
    await creerAbonnement(b.id, { formule_id: starter.id });
    const dem = await prismaAdmin.abonnement.findFirstOrThrow({ where: { boutique_id: b.id, statut: 'en_attente' } });

    const val = await request(app).post(`/api/admin/abonnements/${dem.id}/valider`)
      .set('Authorization', jetonMarchand(admin)).send({});
    expect(val.status).toBe(200);
    expect((await relire(b.id)).formule_id).toBe(starter.id);

    const vitrine = await request(app).get(`/api/vitrine/${b.slug}/produits?par_page=48`);
    expect(vitrine.status).toBe(200);
    expect(vitrine.body.total).toBe(30);
    expect(vitrine.body.produits).toHaveLength(30);

    const liste = await request(app).get('/api/marchand/produits?par_page=50').set('Authorization', jetonMarchand(user));
    expect(liste.status).toBe(200);
    expect(liste.body.total).toBe(35);
    expect(liste.body.produits.filter((p) => p.visible_en_vitrine === false)).toHaveLength(5);
  });
});
