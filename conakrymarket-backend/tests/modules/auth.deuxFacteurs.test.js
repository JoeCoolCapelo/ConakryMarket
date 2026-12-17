const request = require('supertest');
const jwt = require('jsonwebtoken');
const config = require('../../src/core/config');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const totp = require('../../src/core/totp');
const { hacherMotDePasse } = require('../../src/core/password');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand } = require('../helpers/factories');

const MDP = 'motdepasse123';
const EMAIL = 'admin@mail.com';

let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterAll(disconnect);

const post = (chemin, corps, token) => {
  const r = request(app).post(`/api/auth${chemin}`).send(corps);
  return token ? r.set('Authorization', `Bearer ${token}`) : r;
};
const moi = (token) => request(app).get('/api/auth/moi').set('Authorization', `Bearer ${token}`);
const connexion = () => post('/connexion', { email: EMAIL, mot_de_passe: MDP });
const lire = () => prismaAdmin.utilisateur.findUnique({ where: { email: EMAIL } });

// Admin sans 2FA (comme les admins déjà en base au déploiement).
const adminSans2fa = async () => creerMarchand({
  role: 'admin', email: EMAIL, mot_de_passe_hash: await hacherMotDePasse(MDP), totp_active_le: null, totp_secret: null,
});

// Admin avec 2FA actif : renvoie le secret en clair pour calculer les codes.
async function adminAvec2fa({ codes = [] } = {}) {
  const secret = totp.genererSecret();
  await creerMarchand({
    role: 'admin', email: EMAIL, mot_de_passe_hash: await hacherMotDePasse(MDP),
    totp_secret: totp.chiffrer(secret), totp_active_le: new Date(Date.now() - 86_400_000),
    codes_secours: codes.map(totp.hacherCodeSecours),
  });
  return secret;
}
const codeActuel = (secret) => totp.codeTotp(secret, Math.floor(Date.now() / 30000));

describe('activation obligatoire à la première connexion', () => {
  test('connexion : pas de session, étape « a_configurer » ; préparer → QR ; activer → session + 10 codes', async () => {
    await adminSans2fa();
    const c = await connexion();
    expect(c.status).toBe(200);
    expect(c.body).not.toHaveProperty('token');
    expect(c.body.deux_facteurs).toBe('a_configurer');
    const { jeton_2fa } = c.body;

    const prep = await post('/2fa/preparer', { jeton_2fa });
    expect(prep.status).toBe(200);
    expect(prep.body.qr).toMatch(/^data:image\/png;base64,/);
    expect(prep.body.cle).toMatch(/^[A-Z2-7]{32}$/);
    expect((await lire()).totp_secret_attente).not.toContain(prep.body.cle);

    expect((await post('/2fa/activer', { jeton_2fa, code: '000000' })).body.code).toBe('CODE_INVALIDE');
    const act = await post('/2fa/activer', { jeton_2fa, code: codeActuel(prep.body.cle) });
    expect(act.status).toBe(200);
    expect(act.body.codes_secours).toHaveLength(10);
    expect(act.body.user.deux_facteurs).toBe(true);
    expect((await moi(act.body.token)).status).toBe(200);

    const u = await lire();
    expect(u.totp_active_le).not.toBeNull();
    expect(u.totp_secret_attente).toBeNull();
    expect(u.codes_secours).toHaveLength(10);
    const alerte = await prismaAdmin.notification.findFirst({ where: { type: 'auth.2fa_active' } });
    expect(alerte).not.toBeNull();
  });

  test('un admin sans 2FA avec une ancienne session est refusé', async () => {
    const u = await adminSans2fa();
    expect((await moi(signerJeton({ sub: u.id, role: 'admin' }))).status).toBe(401);
  });

  test('activer sans avoir préparé, ou admin déjà équipé : refusé', async () => {
    await adminSans2fa();
    const { jeton_2fa } = (await connexion()).body;
    expect((await post('/2fa/activer', { jeton_2fa, code: '123456' })).status).toBe(400);
  });
});

describe('connexion d’un admin équipé', () => {
  test('étape « requis », puis code de l’appli → session ; le même code ne resert pas', async () => {
    const secret = await adminAvec2fa();
    const c = await connexion();
    expect(c.body.deux_facteurs).toBe('requis');
    expect(c.body).not.toHaveProperty('token');
    const code = codeActuel(secret);
    const v = await post('/2fa/verifier', { jeton_2fa: c.body.jeton_2fa, code });
    expect(v.status).toBe(200);
    expect(v.body.user.role).toBe('admin');
    expect((await moi(v.body.token)).status).toBe(200);

    const encore = await connexion();
    const rejeu = await post('/2fa/verifier', { jeton_2fa: encore.body.jeton_2fa, code });
    expect(rejeu.status).toBe(400);
    expect(rejeu.body.code).toBe('CODE_INVALIDE');
  });

  test('code de secours : accepté une seule fois', async () => {
    await adminAvec2fa({ codes: ['abcd-efgh', 'jkmn-pqrs'] });
    const { jeton_2fa } = (await connexion()).body;
    expect((await post('/2fa/verifier', { jeton_2fa, code: 'ABCD EFGH' })).status).toBe(200);
    expect((await lire()).codes_secours).toHaveLength(1);
    const second = (await connexion()).body.jeton_2fa;
    expect((await post('/2fa/verifier', { jeton_2fa: second, code: 'abcd-efgh' })).status).toBe(400);
  });

  test('5 codes faux : le jeton temporaire est bloqué, il faut retaper le mot de passe', async () => {
    const secret = await adminAvec2fa();
    const { jeton_2fa } = (await connexion()).body;
    for (let i = 0; i < 5; i++) expect((await post('/2fa/verifier', { jeton_2fa, code: '000000' })).status).toBe(400);
    const bloque = await post('/2fa/verifier', { jeton_2fa, code: codeActuel(secret) });
    expect(bloque.status).toBe(401);
    expect(bloque.body.code).toBe('JETON_2FA_INVALIDE');
    const nouveau = (await connexion()).body.jeton_2fa;
    expect((await post('/2fa/verifier', { jeton_2fa: nouveau, code: codeActuel(secret) })).status).toBe(200);
  });

  test('le jeton temporaire n’ouvre aucune route protégée ; jeton expiré ou inventé refusé', async () => {
    await adminAvec2fa();
    const { jeton_2fa } = (await connexion()).body;
    expect((await moi(jeton_2fa)).status).toBe(401);
    expect((await request(app).get('/api/admin/boutiques').set('Authorization', `Bearer ${jeton_2fa}`)).status).toBe(401);
    // Une session normale ne sert pas de jeton temporaire.
    const u = await lire();
    const session = signerJeton({ sub: u.id, role: 'admin' });
    expect((await post('/2fa/verifier', { jeton_2fa: session, code: '123456' })).status).toBe(401);
    const forge = jwt.sign({ but: '2fa' }, config.jwtSecret, { subject: u.id, expiresIn: '5m' });
    expect((await post('/2fa/verifier', { jeton_2fa: forge, code: '123456' })).status).toBe(401);
  });

  test('une session admin émise avant l’activation du 2FA est refusée', async () => {
    await adminAvec2fa();
    const u = await lire();
    const ancienne = jwt.sign({ role: 'admin', iat: Math.floor(u.totp_active_le.getTime() / 1000) - 60 }, config.jwtSecret,
      { subject: u.id, expiresIn: '1h', algorithm: 'HS256' });
    expect((await moi(ancienne)).status).toBe(401);
  });
});

describe('vendeurs : connexion inchangée', () => {
  test('session directe, sans étape 2FA', async () => {
    await creerMarchand({ email: 'awa@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP) });
    const r = await post('/connexion', { email: 'awa@mail.com', mot_de_passe: MDP });
    expect(r.status).toBe(200);
    expect(typeof r.body.token).toBe('string');
    expect(r.body).not.toHaveProperty('deux_facteurs');
    expect(r.body.user.deux_facteurs).toBe(false);
    expect((await post('/2fa/preparer', { jeton_2fa: 'x' })).status).toBe(401);
  });
});

describe('profil admin', () => {
  const session = async () => {
    const u = await lire();
    return signerJeton({ sub: u.id, role: 'admin' });
  };

  test('régénérer les codes de secours : code de l’appli requis', async () => {
    const secret = await adminAvec2fa({ codes: ['abcd-efgh'] });
    const token = await session();
    expect((await post('/2fa/codes-secours', { code: '000000' }, token)).status).toBe(400);
    const r = await post('/2fa/codes-secours', { code: codeActuel(secret) }, token);
    expect(r.status).toBe(200);
    expect(r.body.codes_secours).toHaveLength(10);
    expect((await lire()).codes_secours).not.toContain(totp.hacherCodeSecours('abcd-efgh'));
  });

  test('désactiver : mot de passe et code requis ; session fermée, alerte envoyée, 2FA redemandé', async () => {
    const secret = await adminAvec2fa();
    const token = await session();
    expect((await post('/2fa/desactiver', { mot_de_passe: 'mauvais-mdp', code: codeActuel(secret) }, token)).status).toBe(400);
    const r = await post('/2fa/desactiver', { mot_de_passe: MDP, code: codeActuel(secret) }, token);
    expect(r.status).toBe(200);
    const u = await lire();
    expect(u.totp_active_le).toBeNull();
    expect(u.totp_secret).toBeNull();
    expect(u.codes_secours).toEqual([]);
    expect((await moi(token)).status).toBe(401);
    expect(await prismaAdmin.notification.findFirst({ where: { type: 'auth.2fa_desactive' } })).not.toBeNull();
    expect((await connexion()).body.deux_facteurs).toBe('a_configurer');
  });

  test('routes du profil 2FA réservées aux admins', async () => {
    const v = await creerMarchand();
    const token = signerJeton({ sub: v.id, role: 'marchand' });
    expect((await post('/2fa/codes-secours', { code: '123456' }, token)).status).toBe(403);
  });
});
