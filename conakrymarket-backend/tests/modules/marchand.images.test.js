const request = require('supertest');
const { createApp } = require('../../src/app');
const images = require('../../src/core/images');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterEach(() => jest.restoreAllMocks());
afterAll(disconnect);

async function marchandAvecBoutique() {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id });
  return { boutique, auth: jetonMarchand(user) };
}

const urlDe = (id) => `https://res.cloudinary.com/cm-test/image/upload/v1/conakrymarket/boutiques/${id}/x.jpg`;
const envoyer = (auth, buffer, options) =>
  request(app).post('/api/marchand/images').set('Authorization', auth).attach('image', buffer, options);

function simulerCloudinary(boutique) {
  jest.spyOn(images, 'imagesConfigurees').mockReturnValue(true);
  return jest.spyOn(images, 'televerserImage').mockResolvedValue({ url: urlDe(boutique.id), public_id: 'p' });
}

describe('POST /api/marchand/images', () => {
  test('sans jeton → 401', async () => {
    const res = await request(app).post('/api/marchand/images');
    expect(res.status).toBe(401);
  });

  test('PNG de 1 Ko → 201 { url }, dossier de la boutique', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const mock = simulerCloudinary(boutique);
    const res = await envoyer(auth, Buffer.alloc(1024, 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ url: urlDe(boutique.id) });
    expect(mock).toHaveBeenCalledWith(expect.any(Buffer), { dossier: `conakrymarket/boutiques/${boutique.id}` });
  });

  test('échec de Cloudinary → 502 IMAGES_INDISPONIBLES, message français', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    simulerCloudinary(boutique).mockRejectedValue(new Error('cloudinary down'));
    const res = await envoyer(auth, Buffer.alloc(1024, 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(502);
    expect(res.body.code).toBe('IMAGES_INDISPONIBLES');
    expect(res.body.message).toBe("Le service d'images est momentanément indisponible.");
  });

  test('text/plain → 400 IMAGE_FORMAT, rien téléversé', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const mock = simulerCloudinary(boutique);
    const res = await envoyer(auth, Buffer.from('bonjour'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_FORMAT');
    expect(mock).not.toHaveBeenCalled();
  });

  test('6 Mo → 413 IMAGE_TROP_LOURDE', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const mock = simulerCloudinary(boutique);
    const res = await envoyer(auth, Buffer.alloc(6 * 1024 * 1024, 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('IMAGE_TROP_LOURDE');
    expect(mock).not.toHaveBeenCalled();
  });

  test('mauvais nom de champ → 400 IMAGE_INVALIDE', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    simulerCloudinary(boutique);
    const res = await request(app).post('/api/marchand/images').set('Authorization', auth)
      .attach('fichier', Buffer.alloc(10, 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_INVALIDE');
  });

  test('sans fichier → 400 IMAGE_MANQUANTE', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    simulerCloudinary(boutique);
    const res = await request(app).post('/api/marchand/images').set('Authorization', auth);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IMAGE_MANQUANTE');
  });

  test('Cloudinary non configuré → 503 IMAGES_INDISPONIBLES', async () => {
    const { auth } = await marchandAvecBoutique();
    const res = await envoyer(auth, Buffer.alloc(1024, 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('IMAGES_INDISPONIBLES');
  });
});
