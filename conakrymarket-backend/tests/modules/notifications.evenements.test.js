const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { expirerCommandes } = require('../../src/jobs/expirationCommandes');
const { recalculerStatuts, appliquerTransition } = require('../../src/jobs/statutsAbonnements');
const { envoyerNotifications } = require('../../src/jobs/notifications/envoi');
const { definirAdaptateur } = require('../../src/jobs/notifications/adaptateurs');
const { resetDb, disconnect } = require('../helpers/db');
const {
  jetonMarchand, creerMarchand, creerAdmin, creerBoutique, creerProduit, creerMoyenPaiement, creerCommande, creerAbonnement,
} = require('../helpers/factories');

const JOUR_MS = 24 * 60 * 60 * 1000;
const dans = (jours) => new Date(Date.now() + jours * JOUR_MS);

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
  definirAdaptateur({ envoyer: async () => {} });
});
afterAll(async () => {
  definirAdaptateur(null);
  await disconnect();
});

const notifs = (where = {}) => prismaAdmin.notification.findMany({ where, orderBy: { cree_le: 'asc' } });
// Les produits de ces tests valent 10 000 GNF (valeur par défaut de la fabrique).
const commander = (slug, corps) => request(app).post(`/api/vitrine/${slug}/commandes`).send({
  total_attendu: corps.articles.reduce((s, a) => s + 10000 * a.quantite, 0), ...corps,
});

async function marchandAvecBoutique(overrides = {}) {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id, ...overrides });
  return { user, boutique, auth: jetonMarchand(user) };
}

describe('commande créée', () => {
  test('avec email client : une ligne commerçant, une ligne client avec le lien de suivi', async () => {
    const { user, boutique } = await marchandAvecBoutique();
    await creerMoyenPaiement(boutique.id);
    const p = await creerProduit(boutique.id, { stock: 5 });
    const res = await commander(boutique.slug, {
      client: { nom: 'Mariama', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu', email: 'mariama@example.com' },
      mode_paiement: 'orange_money', articles: [{ produit_id: p.id, quantite: 1 }],
    });
    expect(res.status).toBe(201);
    const lignes = await notifs();
    expect(lignes).toHaveLength(2);
    const m = lignes.find((l) => l.destinataire_utilisateur_id === user.id);
    const c = lignes.find((l) => l.destinataire_email === 'mariama@example.com');
    expect(m).toBeDefined();
    expect(c.contenu_html).toContain(`/b/${boutique.slug}/suivi/${res.body.commande.jeton_suivi}`);
    expect(c.contenu).toContain('10 000 GNF');
    expect(m.contenu).toContain('10 000 GNF');
  });

  test('sans email client : une seule ligne', async () => {
    const { boutique } = await marchandAvecBoutique();
    await creerMoyenPaiement(boutique.id);
    const p = await creerProduit(boutique.id, { stock: 5 });
    const res = await commander(boutique.slug, {
      client: { nom: 'Mariama', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu' }, mode_paiement: 'orange_money', articles: [{ produit_id: p.id, quantite: 1 }],
    });
    expect(res.status).toBe(201);
    expect(await notifs()).toHaveLength(1);
  });

  test('rupture de stock : 409 et aucune notification', async () => {
    const { boutique } = await marchandAvecBoutique();
    await creerMoyenPaiement(boutique.id);
    const p = await creerProduit(boutique.id, { stock: 1 });
    const res = await commander(boutique.slug, {
      client: { nom: 'Mariama', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu', email: 'mariama@example.com' },
      mode_paiement: 'orange_money', articles: [{ produit_id: p.id, quantite: 3 }],
    });
    expect(res.status).toBe(409);
    expect(await notifs()).toHaveLength(0);
  });

  test('Brevo en panne : la commande répond 201, rien n’est envoyé dans la requête', async () => {
    const appels = [];
    definirAdaptateur({ envoyer: async (m) => { appels.push(m); throw new Error('Brevo down'); } });
    const { boutique } = await marchandAvecBoutique();
    await creerMoyenPaiement(boutique.id);
    const p = await creerProduit(boutique.id, { stock: 5 });
    const res = await commander(boutique.slug, {
      client: { nom: 'Mariama', telephone: '621234567', quartier: 'Kaloum', details: 'Près du marché, portail bleu', email: 'mariama@example.com' },
      mode_paiement: 'orange_money', articles: [{ produit_id: p.id, quantite: 1 }],
    });
    expect(res.status).toBe(201);
    expect(appels).toHaveLength(0);
    expect((await notifs()).every((l) => l.statut === 'en_attente')).toBe(true);
    await envoyerNotifications();
    expect(appels.length).toBeGreaterThan(0);
  });
});

describe('changement de statut', () => {
  const patch = (auth, id, statut) => request(app).patch(`/api/marchand/commandes/${id}/statut`).set('Authorization', auth).send({ statut });

  test('confirmee puis livree : deux lignes pour le client', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const cmd = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { email: 'c@example.com' } });
    expect((await patch(auth, cmd.id, 'confirmee')).status).toBe(200);
    expect((await patch(auth, cmd.id, 'livree')).status).toBe(200);
    const lignes = await notifs();
    expect(lignes.map((l) => l.cle_unicite).sort()).toEqual([`commande.statut:${cmd.id}:confirmee`, `commande.statut:${cmd.id}:livree`]);
    expect(lignes.every((l) => l.destinataire_email === 'c@example.com')).toBe(true);
    expect(lignes[0].contenu_html).toContain(`/b/${boutique.slug}/suivi/${cmd.jeton_suivi}`);
  });

  test('client sans email : aucune ligne', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const cmd = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }] });
    expect((await patch(auth, cmd.id, 'confirmee')).status).toBe(200);
    expect(await notifs()).toHaveLength(0);
  });

  test('expiration automatique : une ligne annulee pour le client', async () => {
    const { boutique } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id);
    const cmd = await creerCommande(boutique.id, {
      articles: [{ produit: p, quantite: 1 }], client: { email: 'c@example.com' }, cree_le: new Date(Date.now() - 73 * 3600_000),
    });
    await expect(expirerCommandes()).resolves.toEqual({ expirees: 1, ignorees: 0 });
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].cle_unicite).toBe(`commande.statut:${cmd.id}:annulee`);
    expect(lignes[0].destinataire_email).toBe('c@example.com');
  });
});

describe('abonnement', () => {
  const valider = (auth, id) => request(app).post(`/api/admin/abonnements/${id}/valider`).set('Authorization', auth).send({});
  const refuser = (auth, id, note) => request(app).post(`/api/admin/abonnements/${id}/refuser`).set('Authorization', auth).send({ note });

  async function admin() {
    return jetonMarchand(await creerAdmin());
  }

  test('demande de paiement : une ligne au rôle admin', async () => {
    await prismaAdmin.reglagePlateforme.update({ where: { cle: 'numero_orange_money_plateforme' }, data: { valeur: '+224620000099' } });
    viderCacheReglages();
    const { boutique, auth } = await marchandAvecBoutique();
    const formule = await prismaAdmin.formule.findUniqueOrThrow({ where: { nom: 'Pro' } });
    const res = await request(app).post('/api/marchand/abonnement/demandes').set('Authorization', auth)
      .send({ formule_id: formule.id, duree: 'mensuel', reference: 'OM-1' });
    expect(res.status).toBe(201);
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ destinataire_role: 'admin', cle_unicite: `abonnement.soumis:${res.body.demande.id}` });
    expect(lignes[0].sujet).toContain(boutique.nom);
  });

  test('validation : une ligne commerçant, sans 72 h hors réactivation', async () => {
    const { user, boutique } = await marchandAvecBoutique();
    const a = await creerAbonnement(boutique.id);
    expect((await valider(await admin(), a.id)).status).toBe(200);
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].destinataire_utilisateur_id).toBe(user.id);
    expect(lignes[0].contenu).not.toContain('72 h');
  });

  test('validation après suspension : le texte mentionne les 72 h', async () => {
    const { boutique } = await marchandAvecBoutique({ date_fin_essai: dans(-10), date_fin_abonnement: dans(-2) });
    const a = await creerAbonnement(boutique.id);
    expect((await valider(await admin(), a.id)).status).toBe(200);
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].contenu).toContain('72 h');
  });

  test('refus : une ligne qui contient note_admin', async () => {
    const { boutique } = await marchandAvecBoutique();
    const a = await creerAbonnement(boutique.id);
    expect((await refuser(await admin(), a.id, 'Référence introuvable')).status).toBe(200);
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].contenu).toContain('Référence introuvable');
    expect(lignes[0].cle_unicite).toBe(`abonnement.refuse:${a.id}`);
  });
});

describe('transitions d’abonnement', () => {
  test('alerte simultanée (garde et tâche) : une seule ligne abonnement.alerte', async () => {
    const { boutique } = await marchandAvecBoutique({ statut: 'active', date_fin_abonnement: dans(3) });
    await Promise.all([appliquerTransition(boutique, 'alerte'), recalculerStatuts()]);
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].cle_unicite).toBe(`abonnement.alerte:${boutique.id}:${boutique.date_fin_abonnement.toISOString()}`);
    await recalculerStatuts();
    expect(await notifs()).toHaveLength(1);
  });

  test('suspension : une ligne abonnement.suspendu ; passage en active : aucune', async () => {
    const { boutique } = await marchandAvecBoutique({ statut: 'active', date_fin_essai: dans(-9), date_fin_abonnement: dans(-1) });
    await recalculerStatuts();
    const lignes = await notifs();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].type).toBe('abonnement.suspendu');
    expect(lignes[0].cle_unicite).toBe(`abonnement.suspendu:${boutique.id}:${boutique.date_fin_abonnement.toISOString()}`);
    await prismaAdmin.boutique.update({ where: { id: boutique.id }, data: { date_fin_abonnement: dans(30) } });
    await recalculerStatuts();
    expect(await notifs()).toHaveLength(1);
  });
});

describe('blocage', () => {
  const adminAuth = async () => jetonMarchand(await creerAdmin());
  const bloquer = (auth, id, motif) => request(app).post(`/api/admin/boutiques/${id}/bloquer`).set('Authorization', auth).send({ motif });
  const debloquer = (auth, id) => request(app).post(`/api/admin/boutiques/${id}/debloquer`).set('Authorization', auth).send({});

  test('blocage puis second blocage : une seule ligne ; déblocage : une ligne', async () => {
    const { user, boutique } = await marchandAvecBoutique();
    const auth = await adminAuth();
    expect((await bloquer(auth, boutique.id, 'Fraude avérée')).status).toBe(200);
    expect((await bloquer(auth, boutique.id, 'Fraude avérée')).status).toBe(200);
    let lignes = await notifs({ type: 'boutique.bloquee' });
    expect(lignes).toHaveLength(1);
    expect(lignes[0].destinataire_utilisateur_id).toBe(user.id);
    expect(lignes[0].contenu).toContain('Fraude avérée');
    expect((await debloquer(auth, boutique.id)).status).toBe(200);
    lignes = await notifs({ type: 'boutique.debloquee' });
    expect(lignes).toHaveLength(1);
    expect(lignes[0].destinataire_utilisateur_id).toBe(user.id);
  });

  test('double déblocage : une seule ligne ; boutique jamais bloquée : aucune', async () => {
    const { boutique } = await marchandAvecBoutique();
    const auth = await adminAuth();
    expect((await debloquer(auth, boutique.id)).status).toBe(200);
    expect(await notifs()).toHaveLength(0);
    expect((await bloquer(auth, boutique.id, 'Fraude avérée')).status).toBe(200);
    expect((await debloquer(auth, boutique.id)).status).toBe(200);
    expect((await debloquer(auth, boutique.id)).status).toBe(200);
    expect(await notifs({ type: 'boutique.debloquee' })).toHaveLength(1);
  });

  test('deux déblocages concurrents : une seule ligne', async () => {
    const { boutique } = await marchandAvecBoutique();
    const auth = await adminAuth();
    await bloquer(auth, boutique.id, 'Fraude avérée');
    const reps = await Promise.all([debloquer(auth, boutique.id), debloquer(auth, boutique.id)]);
    expect(reps.map((r) => r.status)).toEqual([200, 200]);
    expect(await notifs({ type: 'boutique.debloquee' })).toHaveLength(1);
  });

  test('boutique introuvable : 404 et aucune ligne', async () => {
    const res = await bloquer(await adminAuth(), '00000000-0000-4000-8000-000000000000', 'Motif valable');
    expect(res.status).toBe(404);
    expect(await notifs()).toHaveLength(0);
  });
});
