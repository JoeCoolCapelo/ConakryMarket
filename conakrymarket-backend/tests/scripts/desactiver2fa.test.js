const { prismaAdmin } = require('../../src/core/db/admin');
const { desactiverDeuxFacteurs } = require('../../scripts/lib/creerAdmin');
const { resetDb, disconnect } = require('../helpers/db');
const { creerAdmin, creerMarchand } = require('../helpers/factories');

beforeEach(resetDb);
afterAll(disconnect);

describe('script admin --desactiver-2fa', () => {
  test('efface le 2FA d’un admin (email insensible à la casse)', async () => {
    await creerAdmin({ email: 'chef@mail.com', codes_secours: ['h1'] });
    await desactiverDeuxFacteurs(prismaAdmin, { email: ' Chef@Mail.com ' });
    const u = await prismaAdmin.utilisateur.findUnique({ where: { email: 'chef@mail.com' } });
    expect(u.totp_active_le).toBeNull();
    expect(u.totp_secret).toBeNull();
    expect(u.codes_secours).toEqual([]);
  });

  test('refuse un vendeur ou un email inconnu', async () => {
    await creerMarchand({ email: 'awa@mail.com' });
    await expect(desactiverDeuxFacteurs(prismaAdmin, { email: 'awa@mail.com' })).rejects.toThrow(/Aucun administrateur/);
    await expect(desactiverDeuxFacteurs(prismaAdmin, { email: 'x@mail.com' })).rejects.toThrow(/Aucun administrateur/);
  });
});
