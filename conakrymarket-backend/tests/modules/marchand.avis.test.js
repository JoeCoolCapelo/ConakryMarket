const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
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
const get = (auth, qs = '') => request(app).get(`/api/marchand/avis${qs}`).set('Authorization', auth);
const patch = (auth, id, body) => request(app).patch(`/api/marchand/avis/${id}`).set('Authorization', auth).send(body);

// Deux commandes distinctes (clés uniques commande/produit) → deux avis notés 5 et 1.
async function produitAvecAvis(boutique, notes) {
  const produit = await creerProduit(boutique.id, { stock: 50 });
  const avis = [];
  for (const [i, note] of notes.entries()) {
    const c = await creerCommande(boutique.id, { statut: 'livree', articles: [{ produit, quantite: 1 }], client: { telephone: `+22462000010${i}` } });
    avis.push(await prismaAdmin.avis.create({
      data: { boutique_id: boutique.id, produit_id: produit.id, commande_id: c.id, nom_client: `Fatoumata Diallo${i}`, note, commentaire: `avis ${note}` },
    }));
  }
  return { produit, avis };
}
const noteProduit = async (id) => (await prismaAdmin.produit.findUnique({ where: { id } })).note_moyenne;

describe('avis', () => {
  test('liste avec nom complet, filtres produit_id et masque', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const { produit, avis } = await produitAvecAvis(boutique, [5, 1]);
    await prismaAdmin.avis.update({ where: { id: avis[1].id }, data: { masque: true } });
    const autreProduit = await creerProduit(boutique.id);

    const res = await get(auth);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.avis.find((a) => a.note === 5)).toMatchObject({ produit: { id: produit.id, nom: produit.nom }, nom_client: 'Fatoumata Diallo0', note: 5, masque: false });
    expect((await get(auth, '?masque=true')).body.avis.map((a) => a.id)).toEqual([avis[1].id]);
    expect((await get(auth, '?masque=false')).body.avis.map((a) => a.id)).toEqual([avis[0].id]);
    expect((await get(auth, `?produit_id=${autreProduit.id}`)).body.total).toBe(0);
    expect((await get(auth, '?masque=oui')).status).toBe(400);
  });

  test('masquer/démasquer recalcule note_moyenne et la vitrine cache l’avis masqué', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const { produit, avis } = await produitAvecAvis(boutique, [5, 1]);
    const vitrine = () => request(app).get(`/api/vitrine/${boutique.slug}/produits/${produit.slug}/avis`);

    const m = await patch(auth, avis[1].id, { masque: true });
    expect(m.status).toBe(200);
    expect(m.body.note_moyenne).toBe(5);
    expect(m.body.avis).toMatchObject({ id: avis[1].id, masque: true });
    expect(await noteProduit(produit.id)).toBe(5);
    const v = await vitrine();
    expect(v.body.total).toBe(1);
    expect(v.body.avis[0].note).toBe(5);

    expect((await patch(auth, avis[1].id, { masque: false })).body.note_moyenne).toBe(3);
    expect(await noteProduit(produit.id)).toBe(3);

    await patch(auth, avis[1].id, { masque: true });
    expect((await patch(auth, avis[0].id, { masque: true })).body.note_moyenne).toBe(0);
    expect(await noteProduit(produit.id)).toBe(0);
  });

  test('avis de B → 404 AVIS_INTROUVABLE, rien de modifié ; corps invalide → 400', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const { avis } = await produitAvecAvis(b.boutique, [4]);
    const res = await patch(auth, avis[0].id, { masque: true });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('AVIS_INTROUVABLE');
    expect((await prismaAdmin.avis.findUnique({ where: { id: avis[0].id } })).masque).toBe(false);
    expect((await get(auth)).body.total).toBe(0);
    const { avis: miens } = await produitAvecAvis(boutique, [4]);
    expect((await patch(auth, miens[0].id, { masque: 'oui' })).status).toBe(400);
    expect((await patch(auth, miens[0].id, {})).status).toBe(400);
  });
});
