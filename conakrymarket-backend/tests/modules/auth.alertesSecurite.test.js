const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const totp = require('../../src/core/totp');
const evenements = require('../../src/modules/notifications/evenements');
const securite = require('../../src/modules/auth/securite.service');
const { hacherMotDePasse } = require('../../src/core/password');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand, creerAdmin } = require('../helpers/factories');

const MDP = 'motdepasse123';
let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterEach(() => jest.restoreAllMocks());
afterAll(disconnect);

const connexion = (email, mot_de_passe = 'mauvais-mdp') => request(app).post('/api/auth/connexion').send({ email, mot_de_passe });
const notifs = (type) => prismaAdmin.notification.findMany({ where: { type } });
const vendeur = async () => creerMarchand({ email: 'awa@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP) });
// Échecs anciens écrits directement dans le journal.
const echecsPasses = (utilisateur_id, n, ilYaMs) => prismaAdmin.echecConnexion.createMany({
  data: Array.from({ length: n }, () => ({ utilisateur_id, type: 'mot_de_passe', cree_le: new Date(Date.now() - ilYaMs) })),
});

describe('titulaire : mauvais mots de passe répétés', () => {
  test('5 échecs en 1 h → 1 alerte au titulaire ; 10 → toujours 1', async () => {
    const v = await vendeur();
    for (let i = 0; i < 4; i++) await connexion('awa@mail.com');
    expect(await notifs('auth.echecs_repetes')).toHaveLength(0);
    await connexion('awa@mail.com');
    const n = await notifs('auth.echecs_repetes');
    expect(n).toHaveLength(1);
    expect(n[0].destinataire_utilisateur_id).toBe(v.id);
    for (let i = 0; i < 5; i++) await connexion('awa@mail.com');
    expect(await notifs('auth.echecs_repetes')).toHaveLength(1);
  });

  test('5 échecs dont 1 vieux de 2 h → aucune alerte', async () => {
    const v = await vendeur();
    await echecsPasses(v.id, 1, 2 * 3_600_000);
    for (let i = 0; i < 4; i++) await connexion('awa@mail.com');
    expect(await notifs('auth.echecs_repetes')).toHaveLength(0);
  });

  test('email inconnu : échec journalisé sans compte, aucune alerte au titulaire', async () => {
    for (let i = 0; i < 6; i++) expect((await connexion('inconnu@mail.com')).status).toBe(401);
    const lignes = await prismaAdmin.echecConnexion.findMany();
    expect(lignes).toHaveLength(6);
    expect(lignes.every((l) => l.utilisateur_id === null && l.type === 'mot_de_passe')).toBe(true);
    expect(await notifs('auth.echecs_repetes')).toHaveLength(0);
  });
});

describe('admin visé', () => {
  test('mauvais mot de passe sur un admin → 1 alerte admin par heure', async () => {
    await creerAdmin({ email: 'chef@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP) });
    await connexion('chef@mail.com');
    await connexion('chef@mail.com');
    const n = await notifs('securite.admin_vise');
    expect(n).toHaveLength(1);
    expect(n[0].destinataire_role).toBe('admin');
    expect(n[0].contenu).not.toContain('chef@mail.com');
  });

  test('mauvais code 2FA → alerte admin + échec de type code_2fa', async () => {
    const secret = totp.genererSecret();
    await creerAdmin({ email: 'chef@mail.com', mot_de_passe_hash: await hacherMotDePasse(MDP), totp_secret: totp.chiffrer(secret) });
    const { jeton_2fa } = (await connexion('chef@mail.com', MDP)).body;
    expect((await request(app).post('/api/auth/2fa/verifier').send({ jeton_2fa, code: '000000' })).status).toBe(400);
    expect(await prismaAdmin.echecConnexion.count({ where: { type: 'code_2fa' } })).toBe(1);
    expect(await notifs('securite.admin_vise')).toHaveLength(1);
  });
});

describe('attaque en masse', () => {
  // La limite par IP (10 / 15 min) bloque avant le contrôle du mot de passe : une attaque en masse vient de
  // plusieurs adresses. Chaque createApp() a ses propres compteurs : on change d'app toutes les 9 tentatives.
  test('20 échecs en 10 min → 1 alerte qui cite 20 échecs ; 19 → aucune', async () => {
    for (let i = 0; i < 19; i++) {
      if (i % 9 === 0) app = createApp();
      await connexion(`robot${i}@mail.com`);
    }
    expect(await notifs('securite.attaque_masse')).toHaveLength(0);
    await connexion('robot19@mail.com');
    const n = await notifs('securite.attaque_masse');
    expect(n).toHaveLength(1);
    expect(n[0].contenu).toContain('20 échecs');
    await connexion('robot20@mail.com');
    expect(await notifs('securite.attaque_masse')).toHaveLength(1);
  });
});

describe('une alerte en panne ne bloque jamais la connexion', () => {
  test('evenements qui lève : 401 inchangé, bonne connexion 200', async () => {
    jest.spyOn(evenements, 'echecsRepetes').mockRejectedValue(new Error('panne'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await vendeur();
    for (let i = 0; i < 5; i++) {
      const r = await connexion('awa@mail.com');
      expect(r.status).toBe(401);
      expect(r.body.code).toBe('IDENTIFIANTS_INVALIDES');
    }
    expect((await connexion('awa@mail.com', MDP)).status).toBe(200);
  });

  test('noterEchec ne lève pas même si la base refuse', async () => {
    jest.spyOn(prismaAdmin.echecConnexion, 'create').mockRejectedValue(new Error('base'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(securite.noterEchec({ utilisateur: null, type: 'mot_de_passe' })).resolves.toBeUndefined();
  });
});

describe('purge du journal', () => {
  test('les échecs de plus de 30 jours sont supprimés, les récents gardés', async () => {
    const { purgerEchecsConnexion } = require('../../src/jobs/notifications/envoi');
    const v = await vendeur();
    await echecsPasses(v.id, 2, 31 * 86_400_000);
    await echecsPasses(v.id, 1, 29 * 86_400_000);
    expect(await purgerEchecsConnexion()).toEqual({ supprimes: 2 });
    expect(await prismaAdmin.echecConnexion.count()).toBe(1);
  });
});

describe('attaque en masse : coût maîtrisé', () => {
  test('les comptes visés ne sont comptés qu’au seuil, en SQL, et une seule fois par heure', async () => {
    const findMany = jest.spyOn(prismaAdmin.echecConnexion, 'findMany');
    const v = await vendeur();
    await echecsPasses(v.id, 25, 60_000); // 25 échecs récents sur 1 compte
    await connexion('inconnu@mail.com');
    const [alerte] = await notifs('securite.attaque_masse');
    expect(alerte.contenu).toContain('26 échecs');
    expect(alerte.contenu).toContain('visant 1 compte(s)');
    const requetes = jest.spyOn(prismaAdmin, '$queryRaw');
    await connexion('inconnu2@mail.com'); // alerte de l'heure déjà en file : pas de nouveau calcul
    expect(requetes).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });
});
