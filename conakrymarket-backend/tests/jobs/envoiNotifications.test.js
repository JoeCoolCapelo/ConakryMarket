const { prismaAdmin } = require('../../src/core/db/admin');
const { envoyerNotifications, purgerNotifications } = require('../../src/jobs/notifications/envoi');
const {
  definirAdaptateur, adaptateurParDefaut, creerAdaptateurBrevo, ErreurEnvoi,
} = require('../../src/jobs/notifications/adaptateurs');
const { resetDb, disconnect } = require('../helpers/db');
const { creerMarchand, creerAdmin } = require('../helpers/factories');

const MIN_MS = 60_000;
const JOUR_MS = 24 * 60 * MIN_MS;

// Adaptateur factice : enregistre les appels ; `echec(appel)` peut renvoyer une erreur à lever.
function adaptateurFactice({ echec = () => null, delaiMs = 0 } = {}) {
  const appels = [];
  return {
    appels,
    async envoyer(message) {
      if (delaiMs) await new Promise((r) => setTimeout(r, delaiMs));
      appels.push(message);
      const err = echec(message);
      if (err) throw err;
    },
  };
}

// Échéance explicite dans le passé : le défaut now() vient de l'horloge du serveur PostgreSQL, qui peut avancer
// de quelques millisecondes sur celle de Node.
const creerLigne = (data = {}) => prismaAdmin.notification.create({
  data: {
    type: 'test', destinataire_email: 'client@test.local', sujet: 'Sujet', contenu: 'Texte', contenu_html: '<p>Texte</p>',
    prochain_essai_le: new Date(Date.now() - 60_000), ...data,
  },
});
const relire = (id) => prismaAdmin.notification.findUniqueOrThrow({ where: { id } });
const plus = (date, ms) => new Date(date.getTime() + ms);

let adaptateur;
beforeEach(async () => {
  await resetDb();
  adaptateur = adaptateurFactice();
  definirAdaptateur(adaptateur);
});
afterAll(async () => {
  definirAdaptateur(null);
  await disconnect();
});

describe('envoi', () => {
  test('destinataire de démonstration : traité sans appel à l’adaptateur', async () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});
    const demo = await creerLigne({ destinataire_email: 'mode-fanta@demo.conakrymarket.test', sensible: true });
    const reelle = await creerLigne({ destinataire_email: 'vrai@test.local' });
    const bilan = await envoyerNotifications();
    expect(bilan).toEqual({ envoyees: 2, reessais: 0, echecs: 0 });
    expect(adaptateur.appels.map((m) => m.a)).toEqual(['vrai@test.local']);
    expect((await relire(demo.id)).statut).toBe('envoye');
    expect((await relire(reelle.id)).statut).toBe('envoye');
    expect(info.mock.calls.flat().join(' ')).not.toContain('mode-fanta');
    info.mockRestore();
  });

  test('deux lignes en attente passent en envoye', async () => {
    const a = await creerLigne({ destinataire_email: 'a@test.local' });
    const b = await creerLigne({ destinataire_email: 'b@test.local' });
    const res = await envoyerNotifications();
    expect(res).toEqual({ envoyees: 2, reessais: 0, echecs: 0 });
    expect(adaptateur.appels.map((m) => m.a).sort()).toEqual(['a@test.local', 'b@test.local']);
    expect(adaptateur.appels[0]).toEqual({ a: expect.any(String), sujet: 'Sujet', texte: 'Texte', html: '<p>Texte</p>', type: 'test' });
    for (const id of [a.id, b.id]) {
      const l = await relire(id);
      expect(l.statut).toBe('envoye');
      expect(l.envoye_le).toBeInstanceOf(Date);
      expect(l.verrouille_jusqu_a).toBeNull();
      expect(l.contenu).toBe('Texte');
    }
    expect(await envoyerNotifications()).toEqual({ envoyees: 0, reessais: 0, echecs: 0 });
    expect(adaptateur.appels).toHaveLength(2);
  });

  test('rôle admin : un envoi par admin', async () => {
    await creerAdmin({ email: 'admin1@test.local' });
    await creerAdmin({ email: 'admin2@test.local' });
    await creerMarchand();
    const l = await creerLigne({ destinataire_email: null, destinataire_role: 'admin' });
    await envoyerNotifications();
    expect(adaptateur.appels.map((m) => m.a).sort()).toEqual(['admin1@test.local', 'admin2@test.local']);
    expect((await relire(l.id)).statut).toBe('envoye');
  });

  test("rôle admin : un échec temporaire d'un des envois fait retenter la ligne entière", async () => {
    await creerAdmin({ email: 'admin1@test.local' });
    await creerAdmin({ email: 'admin2@test.local' });
    adaptateur = adaptateurFactice({ echec: (m) => (m.a === 'admin2@test.local' ? new ErreurEnvoi('503', { permanente: false }) : null) });
    definirAdaptateur(adaptateur);
    const l = await creerLigne({ destinataire_email: null, destinataire_role: 'admin' });
    expect(await envoyerNotifications()).toEqual({ envoyees: 0, reessais: 1, echecs: 0 });
    expect(adaptateur.appels).toHaveLength(2);
    expect(await relire(l.id)).toMatchObject({ statut: 'en_attente', tentatives: 1 });
  });

  test("un utilisateur dont l'adresse a changé après l'enfilement reçoit à la nouvelle adresse", async () => {
    const m = await creerMarchand({ email: 'ancienne@test.local' });
    const l = await creerLigne({ destinataire_email: null, destinataire_utilisateur_id: m.id });
    await prismaAdmin.utilisateur.update({ where: { id: m.id }, data: { email: 'nouvelle@test.local' } });
    await envoyerNotifications();
    expect(adaptateur.appels.map((x) => x.a)).toEqual(['nouvelle@test.local']);
    expect((await relire(l.id)).statut).toBe('envoye');
  });
});

test('les lignes réservées partent des plus anciennes aux plus récentes', async () => {
  const base = Date.now() - 10 * MIN_MS;
  for (const i of [3, 1, 4, 0, 2]) {
    await creerLigne({ destinataire_email: `c${i}@test.local`, prochain_essai_le: new Date(base + i * 1000) });
  }
  await envoyerNotifications();
  expect(adaptateur.appels.map((m) => m.a)).toEqual([0, 1, 2, 3, 4].map((i) => `c${i}@test.local`));
});

describe('panne', () => {
  test('erreur temporaire : 1 tentative, nouvel essai à +1 min ; échec après +1, +6 et +36 min', async () => {
    adaptateur = adaptateurFactice({ echec: () => new ErreurEnvoi('Brevo a répondu 503', { permanente: false }) });
    definirAdaptateur(adaptateur);
    const l = await creerLigne();
    const t0 = plus(new Date(), 1000);

    expect(await envoyerNotifications({ maintenant: t0 })).toEqual({ envoyees: 0, reessais: 1, echecs: 0 });
    let r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'en_attente', tentatives: 1, erreur: 'Brevo a répondu 503', verrouille_jusqu_a: null });
    expect(r.prochain_essai_le).toEqual(plus(t0, MIN_MS));

    // Trop tôt : rien n'est repris.
    await envoyerNotifications({ maintenant: plus(t0, 30_000) });
    expect(adaptateur.appels).toHaveLength(1);

    await envoyerNotifications({ maintenant: plus(t0, MIN_MS) });
    r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'en_attente', tentatives: 2 });
    expect(r.prochain_essai_le).toEqual(plus(t0, 6 * MIN_MS));

    await envoyerNotifications({ maintenant: plus(t0, 6 * MIN_MS) });
    r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'en_attente', tentatives: 3 });
    expect(r.prochain_essai_le).toEqual(plus(t0, 36 * MIN_MS));

    expect(await envoyerNotifications({ maintenant: plus(t0, 36 * MIN_MS) })).toEqual({ envoyees: 0, reessais: 0, echecs: 1 });
    r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'echec', tentatives: 4, erreur: 'Brevo a répondu 503', verrouille_jusqu_a: null });
    expect(adaptateur.appels).toHaveLength(4);

    await envoyerNotifications({ maintenant: plus(t0, 1000 * MIN_MS) });
    expect(adaptateur.appels).toHaveLength(4);
  });

  test('une erreur permanente passe directement en echec', async () => {
    adaptateur = adaptateurFactice({ echec: () => new ErreurEnvoi('Brevo a répondu 400 : adresse invalide', { permanente: true }) });
    definirAdaptateur(adaptateur);
    const l = await creerLigne();
    expect(await envoyerNotifications()).toEqual({ envoyees: 0, reessais: 0, echecs: 1 });
    expect(await relire(l.id)).toMatchObject({ statut: 'echec', tentatives: 1, erreur: 'Brevo a répondu 400 : adresse invalide' });
  });

  test("une erreur inattendue (pas une ErreurEnvoi) est réessayée, et l'erreur est tronquée à 500 caractères", async () => {
    adaptateur = adaptateurFactice({ echec: () => new Error('x'.repeat(800)) });
    definirAdaptateur(adaptateur);
    const l = await creerLigne();
    await envoyerNotifications();
    const r = await relire(l.id);
    expect(r).toMatchObject({ statut: 'en_attente', tentatives: 1 });
    expect(r.erreur).toHaveLength(500);
  });

  test('utilisateur sans adresse ou aucun admin : echec permanent sans appel', async () => {
    const l = await creerLigne({ destinataire_email: null, destinataire_role: 'admin' });
    expect(await envoyerNotifications()).toEqual({ envoyees: 0, reessais: 0, echecs: 1 });
    expect(adaptateur.appels).toHaveLength(0);
    expect((await relire(l.id)).statut).toBe('echec');
  });
});

describe('bail', () => {
  test("une ligne réservée (bail dans le futur) n'est pas reprise ; un bail expiré l'est", async () => {
    const maintenant = new Date();
    const reservee = await creerLigne({ verrouille_jusqu_a: plus(maintenant, 4 * MIN_MS) });
    const expiree = await creerLigne({ destinataire_email: 'expiree@test.local', verrouille_jusqu_a: plus(maintenant, -1000) });
    expect(await envoyerNotifications({ maintenant })).toEqual({ envoyees: 1, reessais: 0, echecs: 0 });
    expect(adaptateur.appels.map((m) => m.a)).toEqual(['expiree@test.local']);
    expect((await relire(reservee.id)).statut).toBe('en_attente');
    expect((await relire(expiree.id)).statut).toBe('envoye');
  });

  test('pendant l’envoi, la ligne porte un bail de 5 min', async () => {
    let bailVu;
    const maintenant = new Date();
    const l = await creerLigne();
    definirAdaptateur({
      async envoyer() { bailVu = (await relire(l.id)).verrouille_jusqu_a; },
    });
    await envoyerNotifications({ maintenant });
    expect(bailVu).toEqual(plus(maintenant, 5 * MIN_MS));
  });

  test('un lot qui approche la fin du bail rend ses lignes non traitées, sans compter de tentative', async () => {
    const debut = Date.now();
    const horloge = jest.spyOn(Date, 'now').mockReturnValue(debut);
    try {
      const a = await creerLigne({ destinataire_email: 'a@test.local', prochain_essai_le: new Date(debut - 2 * MIN_MS) });
      const b = await creerLigne({ destinataire_email: 'b@test.local', prochain_essai_le: new Date(debut - MIN_MS) });
      const appels = [];
      definirAdaptateur({ async envoyer(m) { appels.push(m.a); horloge.mockReturnValue(debut + 4.5 * MIN_MS); } });
      expect(await envoyerNotifications()).toEqual({ envoyees: 1, reessais: 0, echecs: 0 });
      expect(appels).toEqual(['a@test.local']);
      expect(await relire(b.id)).toMatchObject({ statut: 'en_attente', tentatives: 0, verrouille_jusqu_a: null });
      expect((await relire(a.id)).statut).toBe('envoye');
    } finally {
      horloge.mockRestore();
    }
  });
});

test('deux workers simultanés sur 20 lignes : exactement 20 envois, sans doublon', async () => {
  adaptateur = adaptateurFactice({ delaiMs: 20 });
  definirAdaptateur(adaptateur);
  for (let i = 0; i < 20; i += 1) await creerLigne({ destinataire_email: `c${i}@test.local` });
  const [r1, r2] = await Promise.all([envoyerNotifications(), envoyerNotifications()]);
  expect(r1.envoyees + r2.envoyees).toBe(20);
  expect(adaptateur.appels).toHaveLength(20);
  expect(new Set(adaptateur.appels.map((m) => m.a)).size).toBe(20);
  expect(await prismaAdmin.notification.count({ where: { statut: 'envoye' } })).toBe(20);
});

describe('ligne sensible', () => {
  test('après envoi, contenu et contenu_html valent [contenu supprimé]', async () => {
    const l = await creerLigne({ sensible: true });
    await envoyerNotifications();
    expect(adaptateur.appels[0].texte).toBe('Texte');
    expect(await relire(l.id)).toMatchObject({ statut: 'envoye', contenu: '[contenu supprimé]', contenu_html: '[contenu supprimé]' });
  });

  test('après echec aussi ; pas après une erreur temporaire', async () => {
    definirAdaptateur(adaptateurFactice({ echec: () => new ErreurEnvoi('503', { permanente: false }) }));
    const temporaire = await creerLigne({ sensible: true });
    await envoyerNotifications();
    expect((await relire(temporaire.id)).contenu).toBe('Texte');

    definirAdaptateur(adaptateurFactice({ echec: () => new ErreurEnvoi('400', { permanente: true }) }));
    const permanente = await creerLigne({ sensible: true });
    await envoyerNotifications();
    expect(await relire(permanente.id)).toMatchObject({ statut: 'echec', contenu: '[contenu supprimé]', contenu_html: '[contenu supprimé]' });
  });
});

test('purge : une ligne envoye de 91 jours est supprimée, une de 89 jours reste', async () => {
  const maintenant = new Date();
  const vieille = await creerLigne({ statut: 'envoye', envoye_le: plus(maintenant, -91 * JOUR_MS) });
  const recente = await creerLigne({ statut: 'envoye', envoye_le: plus(maintenant, -89 * JOUR_MS) });
  const echec = await creerLigne({ statut: 'echec', cree_le: plus(maintenant, -200 * JOUR_MS) });
  expect(await purgerNotifications(maintenant)).toEqual({ supprimees: 1 });
  expect(await prismaAdmin.notification.findUnique({ where: { id: vieille.id } })).toBeNull();
  expect(await prismaAdmin.notification.findUnique({ where: { id: recente.id } })).not.toBeNull();
  expect(await prismaAdmin.notification.findUnique({ where: { id: echec.id } })).not.toBeNull();
});

describe('adaptateurs', () => {
  afterEach(() => jest.restoreAllMocks());

  test("definirAdaptateur(null) remet l'adaptateur par défaut (journal, muet en test)", async () => {
    definirAdaptateur(null);
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});
    await adaptateurParDefaut().envoyer({ a: 'x@test.local', sujet: 'S', texte: 'T', html: '<p>T</p>' });
    expect(info).not.toHaveBeenCalled();
  });

  describe('journal hors test', () => {
    // Recharge config et adaptateurs avec un NODE_ENV donné (même méthode que tests/core/config.test.js).
    function journalEn(env) {
      const anciens = { NODE_ENV: process.env.NODE_ENV, JWT_SECRET: process.env.JWT_SECRET, BREVO_API_KEY: process.env.BREVO_API_KEY, FRONTEND_URL: process.env.FRONTEND_URL };
      let journal;
      try {
        process.env.NODE_ENV = env;
        process.env.JWT_SECRET = 'x'.repeat(40);
        process.env.FRONTEND_URL = 'https://cm.gn';
        delete process.env.BREVO_API_KEY;
        jest.isolateModules(() => { journal = require('../../src/jobs/notifications/adaptateurs').adaptateurParDefaut(); });
      } finally {
        Object.entries(anciens).forEach(([n, v]) => { if (v === undefined) delete process.env[n]; else process.env[n] = v; });
      }
      return journal;
    }
    const message = {
      a: 'x@test.local', sujet: 'Réinitialisation', texte: 'Lien : /reinitialiser-mot-de-passe/JETON', html: '<p>JETON</p>', type: 'auth.mot_de_passe_oublie',
    };

    test('en développement : le contenu est journalisé', async () => {
      const info = jest.spyOn(console, 'info').mockImplementation(() => {});
      await journalEn('development').envoyer(message);
      expect(info).toHaveBeenCalledTimes(1);
      expect(info.mock.calls[0][0]).toContain('x@test.local');
      expect(info.mock.calls[0][0]).toContain('JETON');
    });

    test('en production : type, destinataire et sujet seulement, jamais le contenu', async () => {
      const info = jest.spyOn(console, 'info').mockImplementation(() => {});
      await journalEn('production').envoyer(message);
      expect(info).toHaveBeenCalledTimes(1);
      const ligne = info.mock.calls.flat().join(' ');
      expect(ligne).toContain('auth.mot_de_passe_oublie');
      expect(ligne).toContain('x@test.local');
      expect(ligne).toContain('Réinitialisation');
      expect(ligne).not.toContain('JETON');
    });

    test('hors développement et test : un seul avertissement (BREVO_API_KEY manquante) par processus', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const anciens = { NODE_ENV: process.env.NODE_ENV, JWT_SECRET: process.env.JWT_SECRET, BREVO_API_KEY: process.env.BREVO_API_KEY, FRONTEND_URL: process.env.FRONTEND_URL };
      try {
        Object.assign(process.env, { NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40), FRONTEND_URL: 'https://cm.gn' });
        delete process.env.BREVO_API_KEY;
        jest.isolateModules(() => {
          const a = require('../../src/jobs/notifications/adaptateurs');
          a.adaptateurParDefaut(); a.adaptateurParDefaut();
        });
      } finally {
        Object.entries(anciens).forEach(([n, v]) => { if (v === undefined) delete process.env[n]; else process.env[n] = v; });
      }
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('BREVO_API_KEY');
    });

    test('en développement : aucun avertissement', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      journalEn('development');
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('Brevo', () => {
    const brevo = () => creerAdaptateurBrevo({ apiKey: 'cle-brevo', expediteurEmail: 'no-reply@cm.gn', expediteurNom: 'ConakryMarket' });
    const message = { a: 'client@test.local', sujet: 'Sujet', texte: 'Texte', html: '<p>Texte</p>' };
    const reponse = (status) => new Response(JSON.stringify({ message: 'm' }), { status });

    test('requête : URL, en-tête api-key, corps sender/to/subject/htmlContent/textContent', async () => {
      const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(reponse(201));
      await brevo().envoyer(message);
      const [url, options] = fetch.mock.calls[0];
      expect(url).toBe('https://api.brevo.com/v3/smtp/email');
      expect(options.method).toBe('POST');
      expect(options.headers['api-key']).toBe('cle-brevo');
      expect(options.signal).toBeInstanceOf(AbortSignal);
      expect(JSON.parse(options.body)).toEqual({
        sender: { email: 'no-reply@cm.gn', name: 'ConakryMarket' },
        to: [{ email: 'client@test.local' }],
        subject: 'Sujet',
        htmlContent: '<p>Texte</p>',
        textContent: 'Texte',
      });
    });

    test.each([[400, true], [404, true], [401, false], [403, false], [429, false], [503, false], [500, false]])('réponse %p → permanente %p', async (status, permanente) => {
      jest.spyOn(global, 'fetch').mockResolvedValue(reponse(status));
      const err = await brevo().envoyer(message).catch((e) => e);
      expect(err).toBeInstanceOf(ErreurEnvoi);
      expect(err.permanente).toBe(permanente);
      expect(err.message).toContain(String(status));
    });

    test('délai dépassé → erreur temporaire (AbortController)', async () => {
      jest.spyOn(global, 'fetch').mockImplementation((url, { signal }) => new Promise((_, rejeter) => {
        signal.addEventListener('abort', () => rejeter(signal.reason));
      }));
      const lent = creerAdaptateurBrevo({ apiKey: 'k', expediteurEmail: 'e@cm.gn', expediteurNom: 'CM', delaiMs: 5 });
      const err = await lent.envoyer(message).catch((e) => e);
      expect(err).toBeInstanceOf(ErreurEnvoi);
      expect(err.permanente).toBe(false);
      expect(err.message).toMatch(/délai/);
    });

    test('erreur réseau → temporaire', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
      const err = await brevo().envoyer(message).catch((e) => e);
      expect(err).toBeInstanceOf(ErreurEnvoi);
      expect(err.permanente).toBe(false);
    });
  });
});
