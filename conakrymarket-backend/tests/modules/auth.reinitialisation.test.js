const request = require('supertest');
const jwt = require('jsonwebtoken');
const config = require('../../src/core/config');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const { envoyerNotifications } = require('../../src/jobs/notifications/envoi');
const { definirAdaptateur } = require('../../src/jobs/notifications/adaptateurs');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand } = require('../helpers/factories');
const { hacherMotDePasse } = require('../../src/core/password');

const MESSAGE = 'Si un compte existe pour cet email, un lien de réinitialisation vient d’être envoyé.';
const EMAIL = 'awa@mail.com';

let app;
let user;
beforeEach(async () => {
  await resetDb();
  app = createApp();
  user = await creerMarchand({ email: EMAIL, mot_de_passe_hash: await hacherMotDePasse('ancienmotdepasse') });
});
afterEach(() => definirAdaptateur(null));
afterAll(disconnect);

const demander = (email) => request(app).post('/api/auth/mot-de-passe-oublie').send({ email });
const reinitialiser = (jeton, mot_de_passe = 'nouveaumotdepasse') =>
  request(app).post('/api/auth/reinitialiser-mot-de-passe').send({ jeton, mot_de_passe });
const moi = (token) => request(app).get('/api/auth/moi').set('Authorization', `Bearer ${token}`);
const lignes = () => prismaAdmin.notification.findMany({ orderBy: { cree_le: 'asc' } });
const jetonDeLaLigne = (ligne) => ligne.contenu_html.match(/reinitialiser-mot-de-passe#([A-Za-z0-9_-]+)/)[1];
const jetonAvecIat = (iat) => jwt.sign({ role: user.role, iat }, config.jwtSecret, { subject: user.id, expiresIn: '1h', algorithm: 'HS256' });

describe('POST /api/auth/mot-de-passe-oublie', () => {
  describe('limite horaire par compte', () => {
    // Une app neuve par demande : le limiteur par IP (5/h) ne doit pas masquer la limite par compte.
    const demander = (email) => request(createApp()).post('/api/auth/mot-de-passe-oublie').send({ email });
    const rembobiner = (id) =>
      prismaAdmin.utilisateur.update({ where: { id }, data: { reset_token_expire: new Date(Date.now() + 3600_000 - 180_000) } });

    test('la 6e demande dans l’heure n’enfile rien et répond le même 200 ; un autre compte reste servi', async () => {
      for (let i = 0; i < 5; i++) {
        await rembobiner(user.id);
        expect((await demander(EMAIL)).status).toBe(200);
      }
      expect(await lignes()).toHaveLength(5);
      await rembobiner(user.id);
      const avant = (await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } })).reset_token_hash;
      const sixieme = await demander(EMAIL);
      expect(sixieme.status).toBe(200);
      expect(sixieme.body).toEqual({ message: MESSAGE });
      expect(await lignes()).toHaveLength(5);
      // Le jeton n'a pas été remplacé (transaction annulée).
      expect((await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } })).reset_token_hash).toBe(avant);

      await creerMarchand({ email: 'autre@mail.com' });
      expect((await demander('autre@mail.com')).status).toBe(200);
      expect(await lignes()).toHaveLength(6);
    });

    test('les notifications de plus d’une heure ne comptent plus', async () => {
      for (let i = 0; i < 5; i++) {
        await rembobiner(user.id);
        await demander(EMAIL);
      }
      await prismaAdmin.notification.updateMany({ data: { cree_le: new Date(Date.now() - 3600_000 - 1000) } });
      await rembobiner(user.id);
      await demander(EMAIL);
      expect(await lignes()).toHaveLength(6);
    });

    test('des demandes simultanées ne dépassent jamais le plafond', async () => {
      const ancien = new Date(Date.now() - 600_000);
      for (let i = 0; i < 4; i++) {
        await prismaAdmin.notification.create({
          data: { type: 'auth.mot_de_passe_oublie', destinataire_utilisateur_id: user.id, sujet: 's', contenu: 'c', sensible: true, cree_le: ancien },
        });
      }
      await Promise.all(Array.from({ length: 6 }, () => demander(EMAIL)));
      expect(await lignes()).toHaveLength(5);
    });
  });

  test('email inconnu : 200 générique, aucune notification', async () => {
    const r = await demander('inconnu@mail.com');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: MESSAGE });
    expect(await lignes()).toHaveLength(0);
  });

  test('email existant (majuscules) : même réponse, ligne sensible, hash différent du jeton', async () => {
    const r = await demander('  AWA@Mail.com ');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: MESSAGE });
    const l = await lignes();
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ sensible: true, destinataire_utilisateur_id: user.id, cle_unicite: null });
    const jeton = jetonDeLaLigne(l[0]);
    expect(jeton).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const u = await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } });
    expect(u.reset_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(u.reset_token_hash).not.toBe(jeton);
    const delai = u.reset_token_expire.getTime() - Date.now();
    expect(Math.abs(delai - 3600_000)).toBeLessThan(10_000);
  });

  test('second appel 30 s plus tard : aucune nouvelle ligne ; après 3 min : un nouveau jeton', async () => {
    await demander(EMAIL);
    const u1 = await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } });
    await prismaAdmin.utilisateur.update({ where: { id: user.id }, data: { reset_token_expire: new Date(Date.now() + 3600_000 - 30_000) } });
    const r = await demander(EMAIL);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: MESSAGE });
    expect(await lignes()).toHaveLength(1);
    expect((await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } })).reset_token_hash).toBe(u1.reset_token_hash);

    await prismaAdmin.utilisateur.update({ where: { id: user.id }, data: { reset_token_expire: new Date(Date.now() + 3600_000 - 180_000) } });
    await demander(EMAIL);
    expect(await lignes()).toHaveLength(2);
  });

  test('email invalide : 400 VALIDATION', async () => {
    const r = await demander('pas-un-email');
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION');
  });

  test('limite de débit : 429 au-delà de la limite d’inscription', async () => {
    let dernier;
    for (let i = 0; i <= config.rateLimit.registerMax; i++) dernier = await demander('inconnu@mail.com');
    expect(dernier.status).toBe(429);
  });
});

describe('POST /api/auth/reinitialiser-mot-de-passe', () => {
  async function obtenirJeton() {
    await demander(EMAIL);
    return jetonDeLaLigne((await lignes())[0]);
  }

  test('réinitialisation : connexion avec le nouveau mot de passe, jeton à usage unique', async () => {
    const jeton = await obtenirJeton();
    const r = await reinitialiser(jeton);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: 'Mot de passe modifié. Vous pouvez vous connecter.' });
    const u = await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } });
    expect(u.reset_token_hash).toBeNull();
    expect(u.reset_token_expire).toBeNull();
    expect(u.mot_de_passe_modifie_le).not.toBeNull();
    const c = await request(app).post('/api/auth/connexion').send({ email: EMAIL, mot_de_passe: 'nouveaumotdepasse' });
    expect(c.status).toBe(200);
    const again = await reinitialiser(jeton, 'encoreunautre123');
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('JETON_INVALIDE');
  });

  test('le lien de l\'email porte le jeton après « # » (jamais envoyé au serveur)', async () => {
    await demander(EMAIL);
    const l = (await lignes())[0];
    expect(l.contenu).toMatch(/\/reinitialiser-mot-de-passe#[A-Za-z0-9_-]{43}/);
    expect(l.contenu).not.toMatch(/\/reinitialiser-mot-de-passe\//);
  });

  test('après la réinitialisation, une alerte « mot de passe modifié » part au titulaire, sans le jeton', async () => {
    const jeton = await obtenirJeton();
    expect((await reinitialiser(jeton)).status).toBe(200);
    const alertes = (await lignes()).filter((l) => l.type === 'auth.mot_de_passe_modifie');
    expect(alertes).toHaveLength(1);
    expect(alertes[0].destinataire_utilisateur_id).toBe(user.id);
    expect(alertes[0].sujet).toBe('Votre mot de passe a été modifié');
    expect(alertes[0].contenu).toContain('/mot-de-passe-oublie');
    expect(alertes[0].contenu).not.toContain(jeton);
  });

  test('jeton invalide : aucune alerte enfilée', async () => {
    await reinitialiser('x'.repeat(43));
    expect((await lignes()).filter((l) => l.type === 'auth.mot_de_passe_modifie')).toHaveLength(0);
  });

  test('deux réinitialisations simultanées : une seule réussit', async () => {
    const jeton = await obtenirJeton();
    const rs = await Promise.all([reinitialiser(jeton, 'premiermotdepasse'), reinitialiser(jeton, 'secondmotdepasse')]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  test('jeton inconnu ou expiré : 400 JETON_INVALIDE', async () => {
    expect((await reinitialiser('x'.repeat(43))).body.code).toBe('JETON_INVALIDE');
    const jeton = await obtenirJeton();
    await prismaAdmin.utilisateur.update({ where: { id: user.id }, data: { reset_token_expire: new Date(Date.now() - 1000) } });
    const r = await reinitialiser(jeton);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('JETON_INVALIDE');
    const c = await request(app).post('/api/auth/connexion').send({ email: EMAIL, mot_de_passe: 'nouveaumotdepasse' });
    expect(c.status).toBe(401);
  });

  test('nouveau mot de passe trop court : 400 VALIDATION', async () => {
    const r = await reinitialiser(await obtenirJeton(), 'court');
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION');
  });

  test('limite de débit : 429', async () => {
    let dernier;
    for (let i = 0; i <= config.rateLimit.registerMax; i++) dernier = await reinitialiser('x'.repeat(43));
    expect(dernier.status).toBe(429);
  });

  test('contenu supprimé après envoi', async () => {
    const jeton = await obtenirJeton();
    definirAdaptateur({ envoyer: async ({ a, texte, html }) => {
      expect(a).toBe(EMAIL);
      expect(html).toContain(jeton);
      expect(texte).toContain(jeton);
    } });
    const bilan = await envoyerNotifications();
    expect(bilan.envoyees).toBe(1);
    const l = (await lignes())[0];
    expect(l.statut).toBe('envoye');
    expect(l.contenu).toBe('[contenu supprimé]');
    expect(l.contenu_html).toBe('[contenu supprimé]');
    expect(JSON.stringify(l)).not.toContain(jeton);
  });
});

describe('invalidation des sessions', () => {
  const ENTRE = Math.floor(Date.now() / 1000);

  test('jeton émis avant la réinitialisation : 401 ; émis après : 200', async () => {
    await demander(EMAIL);
    const jeton = jetonDeLaLigne((await lignes())[0]);
    const avant = jetonAvecIat(ENTRE - 10);
    expect((await moi(avant)).status).toBe(200);
    await reinitialiser(jeton);
    expect((await moi(avant)).status).toBe(401);
    expect((await moi(signerJeton({ sub: user.id, role: user.role }))).status).toBe(200);
  });

  test('comparaison à la seconde : iat égal accepté, iat antérieur refusé', async () => {
    await prismaAdmin.utilisateur.update({ where: { id: user.id }, data: { mot_de_passe_modifie_le: new Date((ENTRE + 100) * 1000 + 500) } });
    expect((await moi(jetonAvecIat(ENTRE + 99))).status).toBe(401);
    expect((await moi(jetonAvecIat(ENTRE + 100))).status).toBe(200);
  });

  test('POST /mot-de-passe : nouveau token valable, ancien refusé, mot_de_passe_modifie_le écrit', async () => {
    const ancien = jetonAvecIat(ENTRE - 10);
    const r = await request(app).post('/api/auth/mot-de-passe').set('Authorization', `Bearer ${ancien}`)
      .send({ actuel: 'ancienmotdepasse', nouveau: 'nouveaumotdepasse' });
    expect(r.status).toBe(200);
    expect(r.body.message).toBe('Mot de passe modifié.');
    expect(typeof r.body.token).toBe('string');
    expect((await moi(r.body.token)).status).toBe(200);
    expect((await moi(ancien)).status).toBe(401);
    expect((await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } })).mot_de_passe_modifie_le).not.toBeNull();
    expect((await lignes()).filter((l) => l.type === 'auth.mot_de_passe_modifie')).toHaveLength(1);
  });

  test('POST /mot-de-passe annule un lien de réinitialisation en attente', async () => {
    await demander(EMAIL);
    const jeton = jetonDeLaLigne((await lignes())[0]);
    const r = await request(app).post('/api/auth/mot-de-passe').set('Authorization', `Bearer ${signerJeton({ sub: user.id, role: user.role })}`)
      .send({ actuel: 'ancienmotdepasse', nouveau: 'nouveaumotdepasse' });
    expect(r.status).toBe(200);
    const u = await prismaAdmin.utilisateur.findUnique({ where: { id: user.id } });
    expect(u.reset_token_hash).toBeNull();
    expect(u.reset_token_expire).toBeNull();
    const r2 = await reinitialiser(jeton);
    expect(r2.status).toBe(400);
    expect(r2.body.code).toBe('JETON_INVALIDE');
  });

  test('/moi n’expose pas mot_de_passe_modifie_le', async () => {
    const r = await moi(signerJeton({ sub: user.id, role: user.role }));
    expect(r.body.user).not.toHaveProperty('mot_de_passe_modifie_le');
  });
});
