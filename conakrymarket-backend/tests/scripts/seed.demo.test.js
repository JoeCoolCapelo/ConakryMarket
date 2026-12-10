const request = require('supertest');
const { createApp } = require('../../src/app');
const { prismaAdmin } = require('../../src/core/db/admin');
const { viderCacheReglages } = require('../../src/modules/reglages/reglages.service');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit } = require('../helpers/factories');
const { executerSeed } = require('../../prisma/seed');
const { BOUTIQUES, ESSAI } = require('../../prisma/demo/donnees');

const MOT_DE_PASSE = 'demo-pass-123';
const ENV = { NODE_ENV: 'test', DEMO_PASSWORD: MOT_DE_PASSE };
const SLUGS = [...BOUTIQUES.map((b) => b.slug), ESSAI.slug];
let silence;

beforeEach(async () => {
  await resetDb();
  viderCacheReglages();
  silence = jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => silence.mockRestore());
afterAll(disconnect);

const boutiquesDemo = () => prismaAdmin.boutique.findMany({ where: { slug: { in: SLUGS } } });
const idsActives = async () => (await prismaAdmin.boutique.findMany({
  where: { slug: { in: BOUTIQUES.map((b) => b.slug) } }, select: { id: true },
})).map((b) => b.id);
const comptes = async () => {
  const ids = await idsActives();
  const dans = { boutique_id: { in: ids } };
  return {
    boutiques: await prismaAdmin.boutique.count(),
    utilisateurs: await prismaAdmin.utilisateur.count(),
    categories: await prismaAdmin.categorie.count({ where: dans }),
    produits: await prismaAdmin.produit.count({ where: dans }),
    clients: await prismaAdmin.clientBoutique.count({ where: dans }),
    commandes: await prismaAdmin.commande.count({ where: dans }),
    historique: await prismaAdmin.commandeHistorique.count({ where: dans }),
    avis: await prismaAdmin.avis.count({ where: dans }),
  };
};

describe('seed de démonstration', () => {
  test('volumes : 4 boutiques, 18 produits, 18 commandes dont 6 livrées, 9 avis dont 3 masqués', async () => {
    await executerSeed(prismaAdmin, ENV);
    const boutiques = await boutiquesDemo();
    expect(boutiques).toHaveLength(4);
    const actives = boutiques.filter((b) => b.statut === 'active');
    expect(actives).toHaveLength(3);
    const ids = actives.map((b) => b.id);
    const dans = { boutique_id: { in: ids } };
    expect(await prismaAdmin.produit.count({ where: dans })).toBe(18);
    expect(await prismaAdmin.categorie.count({ where: dans })).toBe(9);
    expect(await prismaAdmin.clientBoutique.count({ where: dans })).toBe(12);
    expect(await prismaAdmin.commande.count({ where: dans })).toBe(18);
    expect(await prismaAdmin.commande.count({ where: { ...dans, statut: 'livree' } })).toBe(6);
    for (const s of ['nouvelle', 'confirmee', 'payee', 'annulee']) {
      expect(await prismaAdmin.commande.count({ where: { ...dans, statut: s } })).toBe(3);
    }
    expect(await prismaAdmin.avis.count({ where: dans })).toBe(9);
    expect(await prismaAdmin.avis.count({ where: { ...dans, masque: true } })).toBe(3);
    const essai = boutiques.find((b) => b.slug === ESSAI.slug);
    expect(essai.statut).toBe('essai');
    expect(await prismaAdmin.commande.count({ where: { boutique_id: essai.id } })).toBe(0);
    const vitrines = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'boutiques_vitrines' } });
    expect(vitrines.valeur).toEqual(BOUTIQUES.map((b) => boutiques.find((x) => x.slug === b.slug).id));
  });

  test('boutiques actives : abonnement à J+60, formule, couleur, moyens de paiement, produits variés', async () => {
    await executerSeed(prismaAdmin, ENV);
    for (const def of BOUTIQUES) {
      const b = await prismaAdmin.boutique.findUniqueOrThrow({
        where: { slug: def.slug }, include: { formule: true, proprietaire: true, moyens_paiement: true, produits: true },
      });
      expect(b.formule.nom).toBe(def.formule);
      expect(b.couleur_principale).toBe(def.couleur);
      expect(b.banniere_url).toBe(def.banniere);
      expect(def.banniere).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(b.proprietaire.email).toBe(`${def.slug}@demo.conakrymarket.test`);
      const jours = (b.date_fin_abonnement.getTime() - Date.now()) / 86400000;
      expect(jours).toBeGreaterThan(59);
      expect(jours).toBeLessThan(61);
      expect(b.moyens_paiement.map((m) => m.type).sort()).toEqual(['especes_livraison', 'orange_money']);
      expect(b.produits.filter((p) => p.mis_en_avant).length).toBeGreaterThanOrEqual(2);
      expect(b.produits.filter((p) => p.prix_barre !== null)).toHaveLength(1);
      expect(b.produits.filter((p) => p.stock === 0)).toHaveLength(1);
    }
  });

  test('historique cohérent, dates étalées sur les 30 derniers jours, jamais dans le futur', async () => {
    await executerSeed(prismaAdmin, ENV);
    const commandes = await prismaAdmin.commande.findMany({
      where: { boutique: { slug: { in: BOUTIQUES.map((b) => b.slug) } } },
      include: { historique: { orderBy: { date: 'asc' } } },
    });
    const maintenant = Date.now();
    for (const c of commandes) {
      expect(c.cree_le.getTime()).toBeLessThanOrEqual(maintenant);
      expect(maintenant - c.cree_le.getTime()).toBeLessThan(30 * 86400000);
      expect(c.historique[0].statut).toBe('nouvelle');
      expect(c.historique[0].date.getTime()).toBe(c.cree_le.getTime());
      expect(c.historique[c.historique.length - 1].statut).toBe(c.statut);
      c.historique.slice(1).forEach((h, i) => expect(h.date.getTime()).toBeGreaterThan(c.historique[i].date.getTime()));
      expect(c.historique[c.historique.length - 1].date.getTime()).toBeLessThanOrEqual(maintenant);
    }
    const ages = commandes.map((c) => Math.floor((maintenant - c.cree_le.getTime()) / 86400000));
    expect(Math.max(...ages)).toBeGreaterThanOrEqual(20);
  });

  test('idempotent : un second appel ne change aucun compte', async () => {
    await executerSeed(prismaAdmin, ENV);
    const avant = await comptes();
    await executerSeed(prismaAdmin, ENV);
    expect(await comptes()).toEqual(avant);
    expect(avant.boutiques).toBe(4);
  });

  test('ne touche pas aux boutiques réelles', async () => {
    const reelle = await creerBoutique({ slug: 'vraie-boutique' });
    await creerProduit(reelle.id);
    await executerSeed(prismaAdmin, ENV);
    const apres = await prismaAdmin.boutique.findUniqueOrThrow({ where: { slug: 'vraie-boutique' } });
    expect(apres.modifie_le).toEqual(reelle.modifie_le);
    expect(await prismaAdmin.produit.count({ where: { boutique_id: reelle.id } })).toBe(1);
    const vitrines = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'boutiques_vitrines' } });
    expect(vitrines.valeur).not.toContain(reelle.id);
  });

  test('refusée en production sans SEED_DEMO, créée avec', async () => {
    await executerSeed(prismaAdmin, { NODE_ENV: 'production', DEMO_PASSWORD: MOT_DE_PASSE });
    expect(await boutiquesDemo()).toHaveLength(0);
    expect(await prismaAdmin.formule.count()).toBe(2);
    await executerSeed(prismaAdmin, { NODE_ENV: 'production', DEMO_PASSWORD: MOT_DE_PASSE, SEED_DEMO: 'true' });
    expect(await boutiquesDemo()).toHaveLength(4);
  });

  test.each([[{}], [{ NODE_ENV: '' }], [{ NODE_ENV: 'staging' }], [{ NODE_ENV: 'prod' }]])(
    'NODE_ENV absent ou autre que development/test (%j) : règles de production, démo refusée sans SEED_DEMO',
    async (env) => {
      await executerSeed(prismaAdmin, { ...env, DEMO_PASSWORD: MOT_DE_PASSE });
      expect(await boutiquesDemo()).toHaveLength(0);
    },
  );

  test('NODE_ENV=development crée la démo', async () => {
    await executerSeed(prismaAdmin, { NODE_ENV: 'development', DEMO_PASSWORD: MOT_DE_PASSE });
    expect(await boutiquesDemo()).toHaveLength(4);
  });

  test('échec en cours de route : aucune boutique partielle visible, la relance reconstruit tout', async () => {
    const espion = jest.spyOn(prismaAdmin.avis, 'update').mockRejectedValueOnce(new Error('réseau coupé'));
    await expect(executerSeed(prismaAdmin, ENV)).rejects.toThrow('réseau coupé');
    espion.mockRestore();
    // La première boutique (partielle) a été supprimée avec ses données ; aucune boutique démo active.
    expect(await prismaAdmin.boutique.count({ where: { slug: { in: SLUGS }, statut: 'active' } })).toBe(0);
    expect(await prismaAdmin.boutique.count({ where: { slug: BOUTIQUES[0].slug } })).toBe(0);
    expect(await prismaAdmin.produit.count()).toBe(0);
    expect(await prismaAdmin.commande.count()).toBe(0);
    const vitrines = await prismaAdmin.reglagePlateforme.findUnique({ where: { cle: 'boutiques_vitrines' } });
    expect(vitrines?.valeur ?? []).toHaveLength(0);

    await executerSeed(prismaAdmin, ENV);
    const boutiques = await boutiquesDemo();
    expect(boutiques).toHaveLength(4);
    expect(boutiques.filter((b) => b.statut === 'active')).toHaveLength(3);
    expect((await comptes()).commandes).toBe(18);
    expect((await comptes()).avis).toBe(9);
  });

  test('sans DEMO_PASSWORD (ou trop court) : aucune boutique démo, aucune erreur', async () => {
    await executerSeed(prismaAdmin, { NODE_ENV: 'test' });
    await executerSeed(prismaAdmin, { NODE_ENV: 'test', DEMO_PASSWORD: 'court' });
    expect(await boutiquesDemo()).toHaveLength(0);
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('DEMO_PASSWORD absent'));
  });

  test('le marchand de démo se connecte et la vitrine est ouverte', async () => {
    await executerSeed(prismaAdmin, ENV);
    const app = createApp();
    const res = await request(app).post('/api/auth/connexion')
      .send({ email: 'mode-fanta@demo.conakrymarket.test', mot_de_passe: MOT_DE_PASSE });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('marchand');
    const vitrine = await request(app).get('/api/vitrine/mode-fanta');
    expect(vitrine.status).toBe(200);
    expect(vitrine.body.disponible).toBe(true);
    const accueil = await request(app).get('/api/public/boutiques-vitrines');
    expect(accueil.status).toBe(200);
    expect(accueil.body.boutiques).toHaveLength(3);
  });

  test('stock = stock initial moins les quantités des commandes non annulées', async () => {
    await executerSeed(prismaAdmin, ENV);
    for (const def of BOUTIQUES) {
      const b = await prismaAdmin.boutique.findUniqueOrThrow({ where: { slug: def.slug } });
      const produits = await prismaAdmin.produit.findMany({ where: { boutique_id: b.id } });
      const articles = await prismaAdmin.commandeArticle.findMany({
        where: { boutique_id: b.id, commande: { statut: { not: 'annulee' } } },
      });
      for (const def_p of def.produits) {
        const p = produits.find((x) => x.nom === def_p.nom);
        const vendu = articles.filter((a) => a.produit_id === p.id).reduce((s, a) => s + a.quantite, 0);
        expect(p.stock).toBe(def_p.stock - vendu);
      }
    }
  });

  test('un avis masqué est exclu de la note moyenne du produit', async () => {
    await executerSeed(prismaAdmin, ENV);
    const masque = await prismaAdmin.avis.findFirstOrThrow({ where: { masque: true } });
    const visibles = await prismaAdmin.avis.findMany({ where: { produit_id: masque.produit_id, masque: false } });
    const produit = await prismaAdmin.produit.findUniqueOrThrow({ where: { id: masque.produit_id } });
    const moyenne = visibles.length ? visibles.reduce((s, a) => s + a.note, 0) / visibles.length : 0;
    expect(produit.note_moyenne).toBeCloseTo(moyenne);
  });

  test('aucun email de démo en attente d\'envoi', async () => {
    await executerSeed(prismaAdmin, ENV);
    const ids = (await boutiquesDemo()).map((b) => b.proprietaire_id);
    expect(await prismaAdmin.notification.count({ where: { destinataire_utilisateur_id: { in: ids } } })).toBe(0);
  });
});
