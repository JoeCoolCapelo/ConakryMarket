const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand } = require('../helpers/factories');
const { hacherMotDePasse } = require('../../src/core/password');

// Une app neuve par test : les limiteurs (en mémoire, par app) repartent de zéro.
let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterAll(disconnect);

const corps = {
  nom: 'Awa Camara', email: 'awa@mail.com', telephone: '+224620000000',
  mot_de_passe: 'motdepasse123', boutique: { nom: 'Épicerie Chez Fanta' },
};
const inscrire = () => request(app).post('/api/auth/inscription').send(corps);
const confirmer = (jeton) => request(app).post('/api/auth/confirmer-email').send({ jeton });
const renvoyer = (token) => request(app).post('/api/auth/renvoyer-confirmation').set('Authorization', `Bearer ${token}`);
const moi = (token) => request(app).get('/api/auth/moi').set('Authorization', `Bearer ${token}`);
const jetonDe = (ligne) => ligne.contenu_html.match(/confirmer-email#([A-Za-z0-9_-]+)/)[1];
const lignes = (type) => prismaAdmin.notification.findMany({ where: { type }, orderBy: { cree_le: 'asc' } });

describe('vérification de l’email à l’inscription', () => {
  test('inscription : compte non confirmé, bienvenue sensible avec le lien de confirmation', async () => {
    const r = await inscrire();
    expect(r.status).toBe(201);
    expect(r.body.user.email_verifie).toBe(false);
    expect(r.body.user).not.toHaveProperty('email_verifie_le');
    const [bienvenue] = await lignes('boutique.bienvenue');
    expect(bienvenue.sensible).toBe(true);
    expect(bienvenue.contenu_html).toContain('Confirmer mon adresse');
    expect(bienvenue.contenu).toMatch(/\/confirmer-email#[A-Za-z0-9_-]{40,}/);
    // Seul le hash est stocké.
    const u = await prismaAdmin.utilisateur.findUnique({ where: { email: corps.email } });
    expect(u.verif_email_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(u.verif_email_hash).not.toBe(jetonDe(bienvenue));
  });

  test('confirmer : 200, puis le compte est confirmé ; second clic : lien invalide', async () => {
    const { body } = await inscrire();
    const jeton = jetonDe((await lignes('boutique.bienvenue'))[0]);
    const r = await confirmer(jeton);
    expect(r.status).toBe(200);
    expect(r.body.message).toMatch(/confirmée/);
    expect((await moi(body.token)).body.user.email_verifie).toBe(true);
    const u = await prismaAdmin.utilisateur.findUnique({ where: { email: corps.email } });
    expect(u.verif_email_hash).toBeNull();

    const encore = await confirmer(jeton);
    expect(encore.status).toBe(400);
    expect(encore.body.code).toBe('LIEN_INVALIDE');
  });

  test('lien expiré ou inventé : 400 LIEN_INVALIDE, compte toujours non confirmé', async () => {
    const { body } = await inscrire();
    const jeton = jetonDe((await lignes('boutique.bienvenue'))[0]);
    await prismaAdmin.utilisateur.update({ where: { email: corps.email }, data: { verif_email_expire: new Date(Date.now() - 1000) } });
    expect((await confirmer(jeton)).body.code).toBe('LIEN_INVALIDE');
    expect((await confirmer('a'.repeat(43))).status).toBe(400);
    expect((await confirmer('')).status).toBe(400);
    expect((await moi(body.token)).body.user.email_verifie).toBe(false);
  });

  test('renvoyer : nouvel email dédié, l’ancien lien ne marche plus ; trop tôt : 429', async () => {
    const { body } = await inscrire();
    const ancien = jetonDe((await lignes('boutique.bienvenue'))[0]);
    // On recule l'envoi précédent de 3 minutes pour passer le délai de 2 minutes.
    await prismaAdmin.utilisateur.update({ where: { email: corps.email }, data: { verif_email_expire: new Date(Date.now() + 48 * 3600_000 - 180_000) } });
    const r = await renvoyer(body.token);
    expect(r.status).toBe(200);
    const [dediee] = await lignes('auth.confirmation_email');
    expect(dediee.sensible).toBe(true);
    expect(dediee.sujet).toMatch(/Confirmez votre adresse/);
    expect((await confirmer(ancien)).status).toBe(400);

    const tropTot = await renvoyer(body.token);
    expect(tropTot.status).toBe(429);
    expect(await lignes('auth.confirmation_email')).toHaveLength(1);

    expect((await confirmer(jetonDe(dediee))).status).toBe(200);
  });

  test('renvoyer : plafond de 5 emails par 24 h', async () => {
    const { body } = await inscrire();
    const reculer = () => prismaAdmin.utilisateur.update({
      where: { email: corps.email }, data: { verif_email_expire: new Date(Date.now() + 48 * 3600_000 - 180_000) },
    });
    for (let i = 0; i < 5; i++) {
      await reculer();
      expect((await renvoyer(body.token)).status).toBe(200);
    }
    await reculer();
    expect((await renvoyer(body.token)).status).toBe(429);
    expect(await lignes('auth.confirmation_email')).toHaveLength(5);
  });

  test('renvoyer quand déjà confirmé : 200 sans email ; sans connexion : 401', async () => {
    const u = await creerMarchand();
    const r = await renvoyer(signerJeton({ sub: u.id, role: u.role }));
    expect(r.status).toBe(200);
    expect(await lignes('auth.confirmation_email')).toHaveLength(0);
    expect((await request(app).post('/api/auth/renvoyer-confirmation')).status).toBe(401);
  });

  test('connexion d’un compte déjà confirmé : email_verifie vrai', async () => {
    await creerMarchand({ email: 'fanta@mail.com', mot_de_passe_hash: await hacherMotDePasse('motdepasse123') });
    const r = await request(app).post('/api/auth/connexion').send({ email: 'fanta@mail.com', mot_de_passe: 'motdepasse123' });
    expect(r.status).toBe(200);
    expect(r.body.user.email_verifie).toBe(true);
  });
});
