const { prismaAdmin } = require('../../src/core/db/admin');
const { withBoutique } = require('../../src/core/db/tenant');
const { enfiler } = require('../../src/modules/notifications/file');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerMarchand } = require('../helpers/factories');

const modele = { sujet: 'Sujet', texte: 'Texte', html: '<p>Texte</p>' };
let A;

beforeEach(async () => { await resetDb(); A = await creerBoutique(); });
afterAll(async () => { await disconnect(); });

const lignes = (type) => prismaAdmin.$queryRaw`SELECT * FROM notifications WHERE type = ${type}`;

test('enfiler insère une ligne en attente sous withBoutique', async () => {
  await withBoutique(A.id, (tx) => enfiler(tx, {
    type: 'test.a', destinataire: { email: 'c@test.local' }, modele, cle: 'k1', sensible: true,
  }));
  const [l] = await lignes('test.a');
  expect(l).toMatchObject({
    destinataire_email: 'c@test.local', destinataire_utilisateur_id: null, destinataire_role: null,
    sujet: 'Sujet', contenu: 'Texte', contenu_html: '<p>Texte</p>', statut: 'en_attente',
    tentatives: 0, cle_unicite: 'k1', sensible: true,
  });
  expect(l.prochain_essai_le).toBeInstanceOf(Date);
});

test('même clé : une seule ligne ; sans clé : deux lignes', async () => {
  const dest = { email: 'c@test.local' };
  await withBoutique(A.id, async (tx) => {
    await enfiler(tx, { type: 'test.b', destinataire: dest, modele, cle: 'dup' });
    await enfiler(tx, { type: 'test.b', destinataire: dest, modele, cle: 'dup' });
    await enfiler(tx, { type: 'test.c', destinataire: dest, modele });
    await enfiler(tx, { type: 'test.c', destinataire: dest, modele });
  });
  expect(await lignes('test.b')).toHaveLength(1);
  expect(await lignes('test.c')).toHaveLength(2);
});

test('destinataires utilisateur_id et role admin', async () => {
  const m = await creerMarchand();
  await withBoutique(A.id, async (tx) => {
    await enfiler(tx, { type: 'test.u', destinataire: { utilisateur_id: m.id }, modele });
    await enfiler(tx, { type: 'test.r', destinataire: { role: 'admin' }, modele });
  });
  expect((await lignes('test.u'))[0].destinataire_utilisateur_id).toBe(m.id);
  expect((await lignes('test.r'))[0].destinataire_role).toBe('admin');
});

test('un destinataire invalide est refusé avant tout SQL', async () => {
  await expect(withBoutique(A.id, (tx) => enfiler(tx, { type: 't', destinataire: { email: 'a@b.c', role: 'admin' }, modele })))
    .rejects.toThrow(/destinataire/i);
  await expect(withBoutique(A.id, (tx) => enfiler(tx, { type: 't', destinataire: { role: 'marchand' }, modele })))
    .rejects.toThrow(/destinataire/i);
});

describe('droits et contraintes', () => {
  test('app_user ne peut ni lire ni modifier notifications', async () => {
    await expect(withBoutique(A.id, (tx) => tx.$queryRaw`SELECT id FROM notifications`)).rejects.toThrow(/permission denied/);
    await expect(withBoutique(A.id, (tx) => tx.$executeRaw`UPDATE notifications SET erreur = 'x'`)).rejects.toThrow(/permission denied/);
  });

  test('le CHECK refuse une ligne à deux destinataires', async () => {
    await expect(prismaAdmin.$executeRaw`
      INSERT INTO notifications (id, type, destinataire_email, destinataire_role, sujet, contenu, modifie_le)
      VALUES (gen_random_uuid(), 't', 'a@b.c', 'admin', 's', 'c', now())`).rejects.toThrow(/destinataire/);
  });

  test('le CHECK refuse un rôle autre que admin', async () => {
    await expect(prismaAdmin.$executeRaw`
      INSERT INTO notifications (id, type, destinataire_role, sujet, contenu, modifie_le)
      VALUES (gen_random_uuid(), 't', 'marchand', 's', 'c', now())`).rejects.toThrow(/destinataire/);
  });
});
