const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { resetDb, disconnect } = require('../helpers/db');

const JOUR_MS = 24 * 60 * 60 * 1000;

// Une app neuve par test : les limiteurs (en mémoire, par app) repartent de zéro.
let app;
beforeEach(async () => {
  await resetDb();
  app = createApp();
});
afterAll(disconnect);

const p = (overrides = {}) => ({
  nom: 'Awa Camara',
  email: 'awa@mail.com',
  telephone: '+224620000000',
  mot_de_passe: 'motdepasse123',
  boutique: { nom: 'Épicerie Chez Fanta' },
  ...overrides,
});

const inscrire = (body) => request(app).post('/api/auth/inscription').send(body);
const connecter = (email, mot_de_passe) => request(app).post('/api/auth/connexion').send({ email, mot_de_passe });

describe('POST /api/auth/inscription', () => {
  test('inscription crée marchand + boutique en essai de 14 jours', async () => {
    const r = await inscrire(p());
    expect(r.status).toBe(201);
    expect(typeof r.body.token).toBe('string');
    expect(r.body.user).toEqual({
      id: expect.any(String),
      nom: 'Awa Camara',
      email: 'awa@mail.com',
      telephone: '+224620000000',
      role: 'marchand',
    });
    expect(r.body.boutique.slug).toBe('epicerie-chez-fanta');
    expect(r.body.boutique.nom).toBe('Épicerie Chez Fanta');
    expect(r.body.boutique.statut).toBe('essai');
    const fin = new Date(r.body.boutique.date_fin_essai).getTime();
    expect(Math.abs(fin - (Date.now() + 14 * JOUR_MS))).toBeLessThan(60 * 1000);
    expect(JSON.stringify(r.body)).not.toMatch('mot_de_passe_hash');

    const b = await prismaAdmin.boutique.findUnique({ where: { slug: 'epicerie-chez-fanta' }, include: { formule: true } });
    expect(b.proprietaire_id).toBe(r.body.user.id);
    expect(b.formule.nom).toBe('Starter');
    const u = await prismaAdmin.utilisateur.findUnique({ where: { id: r.body.user.id } });
    expect(u.mot_de_passe_hash).not.toBe('motdepasse123');
  });

  test('durée d’essai lue dans les réglages plateforme', async () => {
    await prismaAdmin.reglagePlateforme.update({ where: { cle: 'duree_essai_jours' }, data: { valeur: 30 } });
    const r = await inscrire(p());
    const fin = new Date(r.body.boutique.date_fin_essai).getTime();
    expect(Math.abs(fin - (Date.now() + 30 * JOUR_MS))).toBeLessThan(60 * 1000);
  });

  test('slug dérivé suffixé si pris', async () => {
    expect((await inscrire(p())).status).toBe(201);
    const r = await inscrire(p({ email: 'fanta@mail.com' }));
    expect(r.status).toBe(201);
    expect(r.body.boutique.slug).toBe('epicerie-chez-fanta-2');
  });

  test('email stocké normalisé (trim + minuscules)', async () => {
    const r = await inscrire(p({ email: '  Awa@Mail.COM ' }));
    expect(r.status).toBe(201);
    expect(r.body.user.email).toBe('awa@mail.com');
  });

  test('email en casse mixte déjà utilisé → 409 EMAIL_UTILISE', async () => {
    await inscrire(p());
    const r = await inscrire(p({ email: 'Awa@Mail.com', boutique: { nom: 'Autre' } }));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('EMAIL_UTILISE');
  });

  test('slug fourni réservé → 400 SLUG_RESERVE', async () => {
    const r = await inscrire(p({ boutique: { nom: 'X boutique', slug: 'admin' } }));
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SLUG_RESERVE');
  });

  test('slug fourni invalide → 400 SLUG_INVALIDE', async () => {
    const r = await inscrire(p({ boutique: { nom: 'X boutique', slug: 'Ma-Boutique' } }));
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SLUG_INVALIDE');
  });

  test('slug fourni déjà pris → 409 SLUG_INDISPONIBLE', async () => {
    await inscrire(p({ boutique: { nom: 'A', slug: 'chez-fanta' } }));
    const r = await inscrire(p({ email: 'fanta@mail.com', boutique: { nom: 'B', slug: 'chez-fanta' } }));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('SLUG_INDISPONIBLE');
    expect(await prismaAdmin.utilisateur.count()).toBe(1);
  });

  test('inscriptions simultanées même slug → une 201, une 409 SLUG_INDISPONIBLE', async () => {
    const [a, b] = await Promise.all([
      inscrire(p({ email: 'a@mail.com', boutique: { nom: 'A', slug: 'meme-slug' } })),
      inscrire(p({ email: 'b@mail.com', boutique: { nom: 'B', slug: 'meme-slug' } })),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect([a, b].find((r) => r.status === 409).body.code).toBe('SLUG_INDISPONIBLE');
    expect(await prismaAdmin.utilisateur.count()).toBe(1);
  });

  test('inscriptions simultanées même email → une 201, une 409 EMAIL_UTILISE', async () => {
    const [a, b] = await Promise.all([
      inscrire(p({ boutique: { nom: 'A' } })),
      inscrire(p({ boutique: { nom: 'B' } })),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect([a, b].find((r) => r.status === 409).body.code).toBe('EMAIL_UTILISE');
  });

  test('échec de création de boutique → aucun utilisateur créé', async () => {
    const r = await inscrire(p({ boutique: { nom: 'X boutique', slug: 'admin' } }));
    expect(r.status).toBe(400);
    expect(await prismaAdmin.utilisateur.count()).toBe(0);
  });

  test('champ inconnu (role: admin) → 400 VALIDATION', async () => {
    const r = await inscrire(p({ role: 'admin' }));
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION');
    expect(await prismaAdmin.utilisateur.count()).toBe(0);
  });

  test('mot de passe trop court ou téléphone manquant → 400 VALIDATION', async () => {
    expect((await inscrire(p({ mot_de_passe: 'court' }))).body.code).toBe('VALIDATION');
    const { telephone, ...sansTel } = p();
    expect((await inscrire(sansTel)).body.code).toBe('VALIDATION');
  });
});

describe('POST /api/auth/connexion', () => {
  beforeEach(async () => {
    await inscrire(p());
  });

  test('connexion OK avec email en majuscules', async () => {
    const r = await connecter('AWA@MAIL.COM', 'motdepasse123');
    expect(r.status).toBe(200);
    expect(typeof r.body.token).toBe('string');
    expect(r.body.user.email).toBe('awa@mail.com');
    expect(r.body.user).not.toHaveProperty('mot_de_passe_hash');
    expect(r.body.boutique.slug).toBe('epicerie-chez-fanta');
  });

  test('mauvais mot de passe → 401 IDENTIFIANTS_INVALIDES', async () => {
    const r = await connecter('awa@mail.com', 'mauvais-mdp');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('IDENTIFIANTS_INVALIDES');
  });

  test('email inconnu → 401 IDENTIFIANTS_INVALIDES (même message)', async () => {
    const inconnu = await connecter('personne@mail.com', 'motdepasse123');
    const mauvais = await connecter('awa@mail.com', 'mauvais-mdp');
    expect(inconnu.status).toBe(401);
    expect(inconnu.body).toEqual(mauvais.body);
  });

  test('11e tentative de connexion en 15 min → 429 TROP_DE_REQUETES', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await connecter('awa@mail.com', 'mauvais-mdp')).status).toBe(401);
    }
    const r = await connecter('awa@mail.com', 'motdepasse123');
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('TROP_DE_REQUETES');
  });
});

describe('GET /api/auth/moi', () => {
  test('GET /moi avec jeton → user + boutique', async () => {
    const { body } = await inscrire(p());
    const r = await request(app).get('/api/auth/moi').set('Authorization', `Bearer ${body.token}`);
    expect(r.status).toBe(200);
    expect(r.body.user).toEqual(body.user);
    expect(r.body.boutique).toEqual(body.boutique);
  });

  test('sans jeton → 401 NON_AUTHENTIFIE', async () => {
    const r = await request(app).get('/api/auth/moi');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });

  test('jeton malformé → 401 NON_AUTHENTIFIE', async () => {
    const r = await request(app).get('/api/auth/moi').set('Authorization', 'Bearer abc.def.ghi');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });

  test("jeton d'un utilisateur supprimé → 401 NON_AUTHENTIFIE", async () => {
    const { body } = await inscrire(p());
    await prismaAdmin.boutique.deleteMany({});
    await prismaAdmin.utilisateur.delete({ where: { id: body.user.id } });
    const r = await request(app).get('/api/auth/moi').set('Authorization', `Bearer ${body.token}`);
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });

  test('jeton signé avec un autre secret → 401', async () => {
    const { body } = await inscrire(p());
    const faux = jwt.sign({ sub: body.user.id, role: 'admin' }, 'un-autre-secret', { expiresIn: '1h' });
    const r = await request(app).get('/api/auth/moi').set('Authorization', `Bearer ${faux}`);
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });

  test('jeton expiré → 401', async () => {
    const config = require('../../src/core/config');
    const { body } = await inscrire(p());
    const expire = jwt.sign({ sub: body.user.id, role: 'marchand', exp: Math.floor(Date.now() / 1000) - 10 }, config.jwtSecret);
    const r = await request(app).get('/api/auth/moi').set('Authorization', `Bearer ${expire}`);
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });
});

describe('authorize', () => {
  const { protect, authorize } = require('../../src/middlewares/auth');

  test('rôle non autorisé → 403 ACCES_INTERDIT, rôle autorisé → 200', async () => {
    const a = createApp({
      extraRoutes: (r) => {
        r.get('/api/x/admin', protect, authorize('admin'), (req, res) => res.json({ ok: 1 }));
        r.get('/api/x/marchand', protect, authorize('marchand', 'admin'), (req, res) => res.json({ id: req.user.id }));
      },
    });
    const { body } = await request(a).post('/api/auth/inscription').send(p());
    const ko = await request(a).get('/api/x/admin').set('Authorization', `Bearer ${body.token}`);
    expect(ko.status).toBe(403);
    expect(ko.body.code).toBe('ACCES_INTERDIT');
    const ok = await request(a).get('/api/x/marchand').set('Authorization', `Bearer ${body.token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.id).toBe(body.user.id);
  });
});
