const request = require('supertest');
const { createHash } = require('crypto');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { signerJeton } = require('../../src/core/jwt');
const totp = require('../../src/core/totp');
const { decrireAppareil } = require('../../src/modules/auth/securite.service');
const { hacherMotDePasse } = require('../../src/core/password');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand, creerAdmin } = require('../helpers/factories');

const MDP = 'motdepasse123';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const UA_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
const empreinte = (a) => createHash('sha256').update(a).digest('hex');

let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterAll(disconnect);

const connexion = (email, appareil, ua = UA_ANDROID) => {
  const r = request(app).post('/api/auth/connexion').set('User-Agent', ua).send({ email, mot_de_passe: MDP });
  return appareil === undefined ? r : r.set('X-Appareil', appareil);
};
const notifs = (type) => prismaAdmin.notification.findMany({ where: { type } });
const lire = (email) => prismaAdmin.utilisateur.findUnique({ where: { email } });
const vendeur = async () => creerMarchand({ email: 'awa@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP) });

describe('nouvel appareil (vendeur)', () => {
  test('premier appareil : enregistré sans alerte ; même appareil : rien ; autre : 1 alerte', async () => {
    await vendeur();
    expect((await connexion('awa@mail.com', 'appareil-a')).status).toBe(200);
    expect((await lire('awa@mail.com')).appareils_connus).toEqual([empreinte('appareil-a')]);
    await connexion('awa@mail.com', 'appareil-a');
    expect(await notifs('auth.nouvel_appareil')).toHaveLength(0);
    await connexion('awa@mail.com', 'appareil-b');
    const n = await notifs('auth.nouvel_appareil');
    expect(n).toHaveLength(1);
    expect(n[0].contenu).toContain('Chrome sur Android');
    expect((await lire('awa@mail.com')).appareils_connus).toHaveLength(2);
  });

  test('sans en-tête, compte avec appareils : alerte, liste inchangée', async () => {
    await vendeur();
    await connexion('awa@mail.com', 'appareil-a');
    expect((await connexion('awa@mail.com')).status).toBe(200);
    expect(await notifs('auth.nouvel_appareil')).toHaveLength(1);
    expect((await lire('awa@mail.com')).appareils_connus).toEqual([empreinte('appareil-a')]);
  });

  test('sans en-tête et sans appareil connu : ni alerte ni enregistrement', async () => {
    await vendeur();
    await connexion('awa@mail.com');
    expect(await notifs('auth.nouvel_appareil')).toHaveLength(0);
    expect((await lire('awa@mail.com')).appareils_connus).toEqual([]);
  });

  test('en-tête de 101 caractères ou avec des caractères interdits : traité comme absent, 200', async () => {
    await vendeur();
    expect((await connexion('awa@mail.com', 'a'.repeat(101))).status).toBe(200);
    expect((await connexion('awa@mail.com', 'x y<z>')).status).toBe(200);
    expect((await lire('awa@mail.com')).appareils_connus).toEqual([]);
  });

  test('11e appareil : 10 empreintes gardées, la plus ancienne sort', async () => {
    await vendeur();
    // La limite par IP (10 / 15 min) compte aussi les connexions réussies : nouvelle app pour la 11e.
    for (let i = 0; i < 11; i++) {
      if (i === 10) app = createApp();
      await connexion('awa@mail.com', `appareil-${i}`);
    }
    const liste = (await lire('awa@mail.com')).appareils_connus;
    expect(liste).toHaveLength(10);
    expect(liste).not.toContain(empreinte('appareil-0'));
    expect(liste).toContain(empreinte('appareil-10'));
  });
});

describe('nouvel appareil (admin)', () => {
  test('après le code 2FA : alerte au titulaire et alerte admin', async () => {
    const secret = totp.genererSecret();
    await creerAdmin({
      email: 'chef@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP), totp_secret: totp.chiffrer(secret),
      appareils_connus: [empreinte('pc-bureau')],
    });
    const { jeton_2fa } = (await connexion('chef@mail.com', 'telephone-inconnu')).body;
    expect(await notifs('auth.nouvel_appareil')).toHaveLength(0); // pas encore de session
    const code = totp.codeTotp(secret, Math.floor(Date.now() / 30000));
    const r = await request(app).post('/api/auth/2fa/verifier').set('X-Appareil', 'telephone-inconnu').set('User-Agent', UA_IPHONE)
      .send({ jeton_2fa, code });
    expect(r.status).toBe(200);
    expect(await notifs('auth.nouvel_appareil')).toHaveLength(1);
    const admin = await notifs('securite.admin_nouvel_appareil');
    expect(admin).toHaveLength(1);
    expect(admin[0].destinataire_role).toBe('admin');
    expect(admin[0].contenu).toContain('Safari sur iPhone');
  });
});

describe('téléphone modifié', () => {
  test('numéro changé : alerte citant ancien et nouveau ; même numéro ou nom seul : rien', async () => {
    const v = await creerMarchand({ telephone: '+224620000001' });
    const token = signerJeton({ sub: v.id, role: 'marchand' });
    const patch = (corps) => request(app).patch('/api/auth/moi').set('Authorization', `Bearer ${token}`).send(corps);
    expect((await patch({ telephone: '+224620000001' })).status).toBe(200);
    expect((await patch({ nom: 'Awa' })).status).toBe(200);
    expect(await notifs('auth.telephone_modifie')).toHaveLength(0);
    expect((await patch({ telephone: '+224620000002' })).status).toBe(200);
    const n = await notifs('auth.telephone_modifie');
    expect(n).toHaveLength(1);
    expect(n[0].contenu).toContain('+224620000001');
    expect(n[0].contenu).toContain('+224620000002');
  });
});

test('decrireAppareil', () => {
  expect(decrireAppareil(UA_ANDROID)).toBe('Chrome sur Android');
  expect(decrireAppareil(UA_IPHONE)).toBe('Safari sur iPhone');
  expect(decrireAppareil(UA_FIREFOX)).toBe('Firefox sur Windows');
  expect(decrireAppareil(UA_EDGE)).toBe('Edge sur Windows');
  expect(decrireAppareil(undefined)).toBe('Appareil inconnu');
});
