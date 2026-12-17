const { prismaAdmin } = require('../../src/core/db/admin');
const evenements = require('../../src/modules/notifications/evenements');
const whatsapp = require('../../src/modules/notifications/whatsapp');
const { envoyerNotifications } = require('../../src/jobs/notifications/envoi');
const { definirAdaptateur, definirAdaptateurWhatsapp, creerAdaptateurCallMeBot } = require('../../src/jobs/notifications/adaptateurs');
const { resetDb, disconnect } = require('../helpers/db');
const { creerAdmin } = require('../helpers/factories');

const CLE = 'cle-secrete-123';
const TEL = '+224620000009';

beforeEach(resetDb);
afterEach(() => {
  whatsapp.definirActif(null);
  definirAdaptateur(null);
  definirAdaptateurWhatsapp(null);
  jest.restoreAllMocks();
});
afterAll(disconnect);

const lignes = (canal) => prismaAdmin.notification.findMany({ where: { canal } });

describe('mise en file', () => {
  test('WhatsApp configuré : attaque en masse → 1 email + 1 WhatsApp court, sans « @ »', async () => {
    whatsapp.definirActif(true);
    await evenements.attaqueMasse(prismaAdmin, { echecs: 37, comptes: 4, heure: '2026-12-17T14' });
    expect(await lignes('email')).toHaveLength(1);
    const wa = await lignes('whatsapp');
    expect(wa).toHaveLength(1);
    expect(wa[0].contenu).toContain('37 échecs');
    expect(wa[0].contenu).not.toContain('@');
    expect(wa[0].contenu.length).toBeLessThan(300);
    // Dédoublonnage par heure aussi pour WhatsApp.
    await evenements.attaqueMasse(prismaAdmin, { echecs: 40, comptes: 4, heure: '2026-12-17T14' });
    expect(await lignes('whatsapp')).toHaveLength(1);
  });

  test('non configuré : aucune ligne WhatsApp, l’email part', async () => {
    whatsapp.definirActif(false);
    await evenements.adminVise(prismaAdmin, { type: 'mot_de_passe', heure: '2026-12-17T14' });
    await evenements.adminNouvelAppareil(prismaAdmin, { appareil: 'Chrome sur Android', le: '17 décembre 2026 à 14:00' });
    await evenements.admin2faDesactive(prismaAdmin);
    expect(await lignes('whatsapp')).toHaveLength(0);
    expect(await lignes('email')).toHaveLength(2);
  });

  test('configuré : admin visé, nouvel appareil admin et 2FA désactivé partent sur WhatsApp', async () => {
    whatsapp.definirActif(true);
    await evenements.adminVise(prismaAdmin, { type: 'code_2fa', heure: '2026-12-17T14' });
    await evenements.adminNouvelAppareil(prismaAdmin, { appareil: 'Chrome sur Android', le: '17 décembre 2026 à 14:00' });
    await evenements.admin2faDesactive(prismaAdmin);
    const types = (await lignes('whatsapp')).map((l) => l.type).sort();
    expect(types).toEqual(['securite.admin_2fa_desactive', 'securite.admin_nouvel_appareil', 'securite.admin_vise']);
  });
});

describe('envoi', () => {
  test('ligne WhatsApp → adaptateur WhatsApp une fois, pas d’email ; ligne email → adaptateur email', async () => {
    await creerAdmin({ email: 'chef@mail.com' });
    whatsapp.definirActif(true);
    await evenements.adminVise(prismaAdmin, { type: 'mot_de_passe', heure: '2026-12-17T14' });
    const email = { envoyer: jest.fn().mockResolvedValue() };
    const wa = { envoyer: jest.fn().mockResolvedValue() };
    definirAdaptateur(email);
    definirAdaptateurWhatsapp(wa);
    expect(await envoyerNotifications()).toEqual({ envoyees: 2, reessais: 0, echecs: 0 });
    expect(wa.envoyer).toHaveBeenCalledTimes(1);
    expect(wa.envoyer.mock.calls[0][0].texte).toContain('compte admin');
    expect(email.envoyer).toHaveBeenCalledTimes(1);
    expect(email.envoyer.mock.calls[0][0].a).toBe('chef@mail.com');
  });

  test('CallMeBot en panne : ligne réessayée plus tard, clé jamais journalisée', async () => {
    whatsapp.definirActif(true);
    await evenements.admin2faDesactive(prismaAdmin);
    const fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'erreur' });
    definirAdaptateurWhatsapp(creerAdaptateurCallMeBot({ telephone: TEL, apiKey: CLE, fetch }));
    const erreurs = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await envoyerNotifications()).toEqual({ envoyees: 0, reessais: 1, echecs: 0 });
    const [ligne] = await lignes('whatsapp');
    expect(ligne.tentatives).toBe(1);
    expect(ligne.erreur).not.toContain(CLE);
    expect(JSON.stringify(erreurs.mock.calls)).not.toContain(CLE);
  });
});

describe('adaptateur CallMeBot', () => {
  test('GET avec phone, text et apikey encodés', async () => {
    const fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => 'Message queued' });
    await creerAdaptateurCallMeBot({ telephone: TEL, apiKey: CLE, fetch }).envoyer({ texte: 'Alerte & test' });
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe('https://api.callmebot.com/whatsapp.php');
    expect(url.searchParams.get('phone')).toBe(TEL);
    expect(url.searchParams.get('apikey')).toBe(CLE);
    expect(url.searchParams.get('text')).toBe('Alerte & test');
  });

  test('réseau injoignable → erreur temporaire sans la clé', async () => {
    const fetch = jest.fn().mockRejectedValue(new Error(`fetch failed https://api.callmebot.com/?apikey=${CLE}`));
    const err = await creerAdaptateurCallMeBot({ telephone: TEL, apiKey: CLE, fetch }).envoyer({ texte: 'x' }).catch((e) => e);
    expect(err.permanente).toBe(false);
    expect(err.message).not.toContain(CLE);
  });
});

test('CallMeBot répond 200 avec un message d’erreur → erreur temporaire, sans le corps', async () => {
  const fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => `APIKey is invalid ${CLE}` });
  const err = await creerAdaptateurCallMeBot({ telephone: TEL, apiKey: CLE, fetch }).envoyer({ texte: 'x' }).catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err.permanente).toBe(false);
  expect(err.message).not.toContain(CLE);
  expect(err.message).not.toContain('APIKey');
});
