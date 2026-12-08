const request = require('supertest');
const { createApp } = require('../../src/app');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { prismaAdmin } = require('../../src/core/db/admin');
const { jetonMarchand, creerMarchand, creerBoutique, creerProduit, creerCategorie, creerCommande } = require('../helpers/factories');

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
const stats = (auth, qs = '') => request(app).get(`/api/marchand/stats${qs}`).set('Authorization', auth);

describe('stats', () => {
  test('chiffre d’affaires, statuts, évolution, stock critique, isolation', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const b = await marchandAvecBoutique();
    const cat = await creerCategorie(boutique.id, { nom: 'Mode' });
    const p = await creerProduit(boutique.id, { nom: 'Pagne', prix: 10000n, stock: 100, categorie_id: cat.id });
    const critique = await creerProduit(boutique.id, { nom: 'Rare', stock: 2 });
    await creerProduit(boutique.id, { nom: 'Inactif', stock: 0, actif: false });
    const pB = await creerProduit(b.boutique.id, { prix: 99000n, stock: 100 });
    const cmd = (statut, q, client) => creerCommande(boutique.id, { statut, articles: [{ produit: p, quantite: q }], client });
    await cmd('payee', 2, { telephone: '+224620000001' });
    await cmd('livree', 3, { telephone: '+224620000002' });
    await cmd('annulee', 5);
    await cmd('nouvelle', 1);
    await creerCommande(b.boutique.id, { statut: 'livree', articles: [{ produit: pB, quantite: 1 }] });

    const res = await stats(auth);
    expect(res.status).toBe(200);
    const { resume, evolution_mensuelle: evo } = res.body;
    expect(resume.chiffre_affaires).toBe(50000);
    expect(resume.commandes_par_statut).toEqual({ nouvelle: 1, confirmee: 0, payee: 1, livree: 1, annulee: 1 });
    expect(resume.nb_clients).toBe(2);
    expect(resume.nb_produits).toBe(3);
    expect(evo).toHaveLength(12);
    expect(evo[11]).toMatchObject({ chiffre_affaires: 50000, nb_commandes: 2 });
    expect(evo[11].mois).toBe(new Date().toISOString().slice(0, 7));
    expect(evo[0]).toMatchObject({ chiffre_affaires: 0, nb_commandes: 0 });
    expect(res.body.ca_par_categorie).toEqual([{ categorie: 'Mode', chiffre_affaires: 50000 }]);
    expect(res.body.ca_par_ville).toEqual([{ ville: 'Non précisée', chiffre_affaires: 50000 }]);
    expect(res.body.top_produits).toEqual([{ nom: 'Pagne', quantite: 5, chiffre_affaires: 50000 }]);
    expect(res.body.stock_critique.map((s) => s.nom)).toEqual(['Rare']);
    expect(res.body.stock_critique[0]).toMatchObject({ id: critique.id, stock: 2 });
    expect(JSON.stringify(res.body)).not.toContain('99000');
  });

  test('mois borné 1–24, mois=3 donne 3 entrées', async () => {
    const { auth } = await marchandAvecBoutique();
    expect((await stats(auth, '?mois=25')).status).toBe(400);
    expect((await stats(auth, '?mois=0')).status).toBe(400);
    const res = await stats(auth, '?mois=3');
    expect(res.body.evolution_mensuelle).toHaveLength(3);
    expect(res.body.resume.chiffre_affaires).toBe(0);
  });

  test('libellés de repli : Sans catégorie, Produit supprimé, ville renseignée', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const sans = await creerProduit(boutique.id, { nom: 'Sans cat', prix: 4000n, stock: 10 });
    const supprime = await creerProduit(boutique.id, { nom: 'Disparu', prix: 6000n, stock: 10 });
    await creerCommande(boutique.id, { statut: 'payee', articles: [{ produit: sans, quantite: 1 }, { produit: supprime, quantite: 1 }] });
    await prismaAdmin.commandeArticle.updateMany({ where: { produit_id: supprime.id }, data: { produit_id: null } });
    await prismaAdmin.produit.delete({ where: { id: supprime.id } });
    await prismaAdmin.commande.updateMany({ where: { boutique_id: boutique.id }, data: { client_ville: 'Conakry' } });

    const res = await stats(auth);
    expect(res.body.ca_par_categorie).toEqual([
      { categorie: 'Produit supprimé', chiffre_affaires: 6000 }, { categorie: 'Sans catégorie', chiffre_affaires: 4000 },
    ]);
    expect(res.body.ca_par_ville).toEqual([{ ville: 'Conakry', chiffre_affaires: 10000 }]);
  });

  test('ca_par_ville regroupe sans tenir compte de la casse ni des espaces', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n, stock: 100 });
    const c1 = await creerCommande(boutique.id, { statut: 'payee', articles: [{ produit: p, quantite: 1 }] });
    const c2 = await creerCommande(boutique.id, { statut: 'payee', articles: [{ produit: p, quantite: 2 }] });
    await prismaAdmin.commande.update({ where: { id: c1.id }, data: { client_ville: 'Conakry' } });
    await prismaAdmin.commande.update({ where: { id: c2.id }, data: { client_ville: ' conakry ' } });
    const res = await stats(auth);
    expect(res.body.ca_par_ville).toEqual([{ ville: 'Conakry', chiffre_affaires: 3000 }]);
  });

  test('commande d’un mois antérieur : bon bucket ; au-delà de la fenêtre : exclue', async () => {
    const { boutique, auth } = await marchandAvecBoutique();
    const p = await creerProduit(boutique.id, { prix: 1000n, stock: 100 });
    const now = new Date();
    const dansMois = (decalage) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - decalage, 15, 12));
    await creerCommande(boutique.id, { statut: 'livree', articles: [{ produit: p, quantite: 2 }], cree_le: dansMois(2) });
    await creerCommande(boutique.id, { statut: 'payee', articles: [{ produit: p, quantite: 7 }], cree_le: dansMois(5) });

    const res = await stats(auth, '?mois=3');
    const evo = res.body.evolution_mensuelle;
    expect(evo).toHaveLength(3);
    expect(evo[0]).toMatchObject({ mois: dansMois(2).toISOString().slice(0, 7), chiffre_affaires: 2000, nb_commandes: 1 });
    expect(evo[1]).toMatchObject({ chiffre_affaires: 0, nb_commandes: 0 });
    expect(evo[2]).toMatchObject({ chiffre_affaires: 0, nb_commandes: 0 });
    expect(res.body.resume.chiffre_affaires).toBe(9000);
  });
});
