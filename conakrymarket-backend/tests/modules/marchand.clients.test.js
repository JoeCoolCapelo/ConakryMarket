const request = require('supertest');
const { createApp } = require('../../src/app');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCommande } = require('../helpers/factories');

let app;
beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  app = createApp();
});
afterAll(disconnect);

async function marchandAvecBoutique() {
  const user = await creerMarchand();
  const boutique = await creerBoutique({ proprietaire_id: user.id });
  return { boutique, auth: jetonMarchand(user) };
}
const get = (auth, chemin) => request(app).get(`/api/marchand/clients${chemin}`).set('Authorization', auth);

describe('clients', () => {
  test('liste triée par total_achats desc puis nom, recherche q sur nom et téléphone', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { nom: 'Aminata', telephone: '+224621000001' } });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 5 }], client: { nom: 'Mamadou', telephone: '+224622000002' } });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { nom: 'Bintou', telephone: '+224623000003' } });

    const tout = await get(auth, '');
    expect(tout.status).toBe(200);
    expect(tout.body.clients.map((c) => c.nom)).toEqual(['Mamadou', 'Aminata', 'Bintou']);
    expect(tout.body.clients[0]).toMatchObject({ telephone: '+224622000002', nb_commandes: 1, total_achats: 5000 });
    expect(tout.body).toMatchObject({ total: 3, page: 1, par_page: 20 });

    const parTel = await get(auth, '?q=621');
    expect(parTel.body.clients.map((c) => c.nom)).toEqual(['Aminata']);
    expect(parTel.body.total).toBe(1);
    const parNom = await get(auth, '?q=MAMA');
    expect(parNom.body.clients.map((c) => c.nom)).toEqual(['Mamadou']);
  });

  test('recherche par téléphone saisi avec espaces, +224 ou 00224', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { nom: 'Aminata', telephone: '+224621000001' } });
    await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { nom: 'Mamadou', telephone: '+224622222222' } });
    const noms = async (q) => (await get(auth, `?q=${encodeURIComponent(q)}`)).body.clients.map((c) => c.nom);
    expect(await noms('622 22 22 22')).toEqual(['Mamadou']);
    expect(await noms('+224622222222')).toEqual(['Mamadou']);
    expect(await noms('00224 622-22-22-22')).toEqual(['Mamadou']);
    expect(await noms('622222222')).toEqual(['Mamadou']);
    expect(await noms('mama')).toEqual(['Mamadou']);
  });

  test('détail : client et 20 dernières commandes ; client de B → 404, absent de la liste', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const autre = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n, stock: 100 });
    const pB = await creerProduit(autre.boutique.id, { prix: 1000n });
    let derniere;
    for (let i = 0; i < 22; i += 1) {
      derniere = await creerCommande(boutique.id, { articles: [{ produit: p, quantite: 1 }], client: { nom: 'Aminata', telephone: '+224621000001' } });
    }
    await creerCommande(autre.boutique.id, { articles: [{ produit: pB, quantite: 1 }], client: { nom: 'ClientB', telephone: '+224629999999' } });

    const liste = await get(auth, '');
    expect(liste.body.clients).toHaveLength(1);
    expect(JSON.stringify(liste.body)).not.toContain('ClientB');
    const id = liste.body.clients[0].id;
    const detail = await get(auth, `/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.client).toMatchObject({ id, nom: 'Aminata', nb_commandes: 22 });
    expect(detail.body.commandes).toHaveLength(20);
    expect(detail.body.commandes[0]).toMatchObject({ id: derniere.id, montant_total: 1000 });
    expect(detail.body.commandes[0].reference).toBeDefined();

    const idB = (await get(autre.auth, '')).body.clients[0].id;
    const refuse = await get(auth, `/${idB}`);
    expect(refuse.status).toBe(404);
    expect(refuse.body.code).toBe('CLIENT_INTROUVABLE');
    expect((await get(auth, '/pas-un-uuid')).status).toBe(400);
  });
});
