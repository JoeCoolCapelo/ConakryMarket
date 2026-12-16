// Comportement de l'isolation par boutique (RLS + withBoutique), spec §7.1.
const { prismaAdmin } = require('../../src/core/db/admin');
const { withBoutique } = require('../../src/core/db/tenant');
const { AppError } = require('../../src/core/errors');
const { enfiler } = require('../../src/modules/notifications/file');
const { resetDb, disconnect } = require('../helpers/db');
const { creerBoutique, creerProduit, creerCategorie, creerMarchand, creerAbonnement } = require('../helpers/factories');

beforeEach(resetDb);
afterAll(disconnect);

// Peuple une boutique avec une ligne dans chaque table tenant.
async function peupler(boutique, suffixe) {
  const bid = boutique.id;
  const categorie = await prismaAdmin.categorie.create({
    data: { boutique_id: bid, nom: `Cat ${suffixe}`, slug: `cat-${suffixe}` },
  });
  const produit = await creerProduit(bid, { nom: `P${suffixe}`, categorie_id: categorie.id });
  await prismaAdmin.moyenPaiement.create({ data: { boutique_id: bid, type: 'orange_money', numero: '620000000' } });
  const client = await prismaAdmin.clientBoutique.create({
    data: { boutique_id: bid, nom: `Client ${suffixe}`, telephone: '620000001' },
  });
  const commande = await prismaAdmin.commande.create({
    data: {
      boutique_id: bid, numero: 1, jeton_suivi: `jeton-${suffixe}-${bid}`, client_id: client.id,
      client_nom: client.nom, client_telephone: client.telephone, montant_total: 1000n,
      mode_paiement: 'especes_livraison',
    },
  });
  await prismaAdmin.commandeArticle.create({
    data: {
      boutique_id: bid, commande_id: commande.id, produit_id: produit.id, nom: produit.nom,
      prix_unitaire: 1000n, quantite: 1, sous_total: 1000n,
    },
  });
  await prismaAdmin.commandeHistorique.create({
    data: { boutique_id: bid, commande_id: commande.id, statut: 'nouvelle', par: 'client' },
  });
  await prismaAdmin.avis.create({
    data: { boutique_id: bid, produit_id: produit.id, commande_id: commande.id, nom_client: 'X', note: 5 },
  });
  return { categorie, produit, client, commande };
}

const MODELES_TENANT = ['moyenPaiement', 'categorie', 'produit', 'clientBoutique', 'commande',
  'commandeArticle', 'commandeHistorique', 'avis'];

describe('lecture', () => {
  test('sans contexte, app_user ne voit aucun produit', async () => {
    const b = await creerBoutique(); await creerProduit(b.id);
    const rows = await prismaAdmin.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE app_user');
      return tx.produit.findMany();
    });
    expect(rows).toHaveLength(0);
  });

  test('sans contexte, app_user ne voit aucune ligne dans aucune table tenant ni boutique', async () => {
    const b = await creerBoutique(); await peupler(b, 'a');
    const comptes = await prismaAdmin.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE app_user');
      const res = {};
      for (const m of [...MODELES_TENANT, 'boutique']) res[m] = await tx[m].count();
      return res;
    });
    for (const m of [...MODELES_TENANT, 'boutique']) expect([m, comptes[m]]).toEqual([m, 0]);
  });

  test('withBoutique(A) ne voit que les produits de A', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await creerProduit(a.id, { nom: 'PA' }); await creerProduit(b.id, { nom: 'PB' });
    const rows = await withBoutique(a.id, tx => tx.produit.findMany());
    expect(rows.map(p => p.nom)).toEqual(['PA']);
  });

  test('withBoutique(A) ne voit que les lignes de A dans chaque table tenant', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await peupler(a, 'a'); await peupler(b, 'b');
    const res = await withBoutique(a.id, async tx => {
      const out = {};
      for (const m of MODELES_TENANT) out[m] = await tx[m].findMany();
      out.boutique = await tx.boutique.findMany();
      return out;
    });
    for (const m of MODELES_TENANT) {
      expect([m, res[m].length]).toEqual([m, 1]);
      expect([m, res[m][0].boutique_id]).toEqual([m, a.id]);
    }
    expect(res.boutique.map(x => x.id)).toEqual([a.id]);
  });

  test('withBoutique avec un UUID inexistant ne renvoie rien', async () => {
    const a = await creerBoutique(); await creerProduit(a.id);
    expect(await withBoutique('00000000-0000-4000-8000-000000000000', tx => tx.produit.findMany())).toEqual([]);
  });
});

describe('écriture', () => {
  test('withBoutique(A) ne peut pas insérer un produit pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.produit.create({ data: { boutique_id: b.id, nom: 'X', slug: 'x', prix: 1n, stock: 1 } })))
      .rejects.toThrow(/row-level security/);
    expect(await prismaAdmin.produit.count()).toBe(0);
  });

  test('withBoutique(A) peut insérer un produit pour A', async () => {
    const a = await creerBoutique();
    const p = await withBoutique(a.id, tx => tx.produit.create({ data: { boutique_id: a.id, nom: 'X', slug: 'x', prix: 1n, stock: 1 } }));
    expect(p.boutique_id).toBe(a.id);
  });

  test('withBoutique(A) ne peut pas modifier la boutique B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique({ nom: 'B' });
    const res = await withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: b.id }, data: { nom: 'pirate' } }));
    expect(res.count).toBe(0);
    expect((await prismaAdmin.boutique.findUnique({ where: { id: b.id } })).nom).toBe('B');
  });

  test('withBoutique(A) peut modifier le slug de A, pas celui de B, ni le statut', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const ok = await withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: a.id }, data: { slug: 'nouveau-slug' } }));
    expect(ok.count).toBe(1);
    const ko = await withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: b.id }, data: { slug: 'pirate-slug' } }));
    expect(ko.count).toBe(0);
    expect((await prismaAdmin.boutique.findUnique({ where: { id: a.id } })).slug).toBe('nouveau-slug');
    expect((await prismaAdmin.boutique.findUnique({ where: { id: b.id } })).slug).toBe(b.slug);
    await expect(withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: a.id }, data: { statut: 'active' } })))
      .rejects.toThrow(/permission denied/);
  });

  test("withBoutique(A) : modifier un produit de B n'affecte aucune ligne", async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const pb = await creerProduit(b.id, { nom: 'PB' });
    const res = await withBoutique(a.id, tx => tx.produit.updateMany({ where: { id: pb.id }, data: { nom: 'pirate' } }));
    expect(res.count).toBe(0);
    const del = await withBoutique(a.id, tx => tx.produit.deleteMany({ where: { id: pb.id } }));
    expect(del.count).toBe(0);
    expect((await prismaAdmin.produit.findUnique({ where: { id: pb.id } })).nom).toBe('PB');
  });

  test('withBoutique(A) ne peut pas déplacer un produit de A vers B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const pa = await creerProduit(a.id);
    await expect(withBoutique(a.id, tx => tx.produit.update({ where: { id: pa.id }, data: { boutique_id: b.id } })))
      .rejects.toThrow(/row-level security/);
    expect((await prismaAdmin.produit.findUnique({ where: { id: pa.id } })).boutique_id).toBe(a.id);
  });
});

describe('abonnements, verrous et réactivation', () => {
  const demande = (boutique, formule, overrides = {}) => ({
    boutique_id: boutique.id, formule_id: formule.id, duree: 'mensuel', montant: formule.prix_mensuel,
    mode_paiement: 'orange_money', ...overrides,
  });
  let formule;
  beforeEach(async () => { formule = await prismaAdmin.formule.findFirst(); });

  test('withBoutique(A) ne voit que les abonnements de A', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const aa = await creerAbonnement(a.id, { formule_id: formule.id });
    await creerAbonnement(b.id, { formule_id: formule.id });
    const rows = await withBoutique(a.id, tx => tx.abonnement.findMany());
    expect(rows.map(r => r.id)).toEqual([aa.id]);
  });

  test('withBoutique(A) ne peut pas créer un abonnement pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.abonnement.create({ data: demande(b, formule) })))
      .rejects.toThrow(/row-level security/);
    expect(await prismaAdmin.abonnement.count()).toBe(0);
  });

  test('withBoutique(A) peut créer un abonnement pour A', async () => {
    const a = await creerBoutique();
    const ab = await withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule) }));
    expect(ab.statut).toBe('en_attente');
  });

  test('withBoutique(A) ne peut pas créer un abonnement déjà traité ou portant une note admin', async () => {
    const a = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule, { statut: 'valide' }) })))
      .rejects.toThrow(/row-level security/);
    await expect(withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule, { note_admin: 'ok' }) })))
      .rejects.toThrow(/row-level security/);
    expect(await prismaAdmin.abonnement.count()).toBe(0);
  });

  test('app_user ne peut pas modifier un abonnement', async () => {
    const a = await creerBoutique();
    const ab = await creerAbonnement(a.id, { formule_id: formule.id });
    await expect(withBoutique(a.id, tx => tx.abonnement.update({ where: { id: ab.id }, data: { statut: 'valide' } })))
      .rejects.toThrow(/permission denied/);
    await expect(withBoutique(a.id, tx => tx.abonnement.deleteMany({ where: { id: ab.id } })))
      .rejects.toThrow(/permission denied/);
  });

  test('une seconde demande en_attente pour A échoue (P2002), pas pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule) }));
    await expect(withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule) })))
      .rejects.toMatchObject({ code: 'P2002' });
    await expect(withBoutique(b.id, tx => tx.abonnement.create({ data: demande(b, formule) }))).resolves.toBeTruthy();
  });

  test('une demande déjà traitée ne bloque pas une nouvelle demande', async () => {
    const a = await creerBoutique();
    await creerAbonnement(a.id, { formule_id: formule.id, statut: 'valide' });
    await creerAbonnement(a.id, { formule_id: formule.id, statut: 'refuse' });
    await expect(withBoutique(a.id, tx => tx.abonnement.create({ data: demande(a, formule) }))).resolves.toBeTruthy();
  });

  test('app_user ne peut ni lire ni écrire verrous_taches', async () => {
    const a = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.$queryRaw`SELECT nom FROM verrous_taches`))
      .rejects.toThrow(/permission denied/);
    await expect(withBoutique(a.id, tx => tx.$executeRaw`INSERT INTO verrous_taches (nom, expire_le) VALUES ('x', now())`))
      .rejects.toThrow(/permission denied/);
  });

  test('app_user ne peut pas modifier boutiques.reactivee_le', async () => {
    const a = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.boutique.updateMany({ where: { id: a.id }, data: { reactivee_le: new Date() } })))
      .rejects.toThrow(/permission denied/);
  });
});

describe('tables plateforme', () => {
  test('app_user ne peut pas lire les utilisateurs', async () => {
    const a = await creerBoutique(); await creerMarchand();
    await expect(withBoutique(a.id, tx => tx.utilisateur.findMany())).rejects.toThrow(/permission denied/);
  });
});

describe('file de notifications', () => {
  test('app_user a INSERT seulement sur notifications', async () => {
    const droit = async (priv) => (await prismaAdmin.$queryRaw`
      SELECT has_table_privilege('app_user', 'notifications', ${priv}) AS ok`)[0].ok;
    expect(await droit('INSERT')).toBe(true);
    for (const priv of ['SELECT', 'UPDATE', 'DELETE']) expect([priv, await droit(priv)]).toEqual([priv, false]);
  });

  // Supabase active la RLS sur toutes les tables publiques : sans politique, l'enfilement était refusé
  // et toute commande échouait en production.
  test('RLS active : app_user peut quand même enfiler une notification', async () => {
    const a = await creerBoutique();
    const [{ rls }] = await prismaAdmin.$queryRaw`SELECT relrowsecurity AS rls FROM pg_class WHERE relname = 'notifications'`;
    expect(rls).toBe(true);
    await withBoutique(a.id, (tx) => enfiler(tx, {
      type: 'test', destinataire: { email: 'client@example.com' }, modele: { sujet: 'Sujet', texte: 'Texte', html: '<p>Texte</p>' },
    }));
    expect(await prismaAdmin.notification.count({ where: { type: 'test' } })).toBe(1);
  });
});

describe('tables partagées en lecture', () => {
  test('RLS active : app_user lit les formules et les réglages', async () => {
    const a = await creerBoutique();
    for (const table of ['formules', 'reglages_plateforme']) {
      const [{ rls }] = await prismaAdmin.$queryRaw`SELECT relrowsecurity AS rls FROM pg_class WHERE relname = ${table}`;
      expect([table, rls]).toEqual([table, true]);
    }
    const [vues, total] = await Promise.all([
      withBoutique(a.id, (tx) => tx.formule.count()),
      prismaAdmin.formule.count(),
    ]);
    expect(total).toBeGreaterThan(0);
    expect(vues).toBe(total);
  });
});

describe('validation et contexte', () => {
  test('withBoutique refuse un identifiant non UUID', async () => {
    const err = await withBoutique('abc', tx => tx.produit.findMany()).catch(e => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ statusCode: 400, code: 'BOUTIQUE_INVALIDE', status: 'fail', isOperational: true });
  });

  test.each([undefined, null, '', "00000000-0000-4000-8000-000000000000' OR 1=1 --"])(
    'withBoutique refuse %p', async (id) => {
      await expect(withBoutique(id, tx => tx.produit.findMany())).rejects.toMatchObject({ code: 'BOUTIQUE_INVALIDE' });
    });

  test('le contexte ne fuit pas après la transaction', async () => {
    const a = await creerBoutique(); await creerProduit(a.id);
    await withBoutique(a.id, tx => tx.produit.findMany());
    const [r] = await prismaAdmin.$queryRaw`SELECT current_user AS u, current_setting('app.boutique_id', true) AS b`;
    expect(r.u).not.toBe('app_user'); expect(r.b || '').toBe('');
  });

  test('le contexte ne fuit pas sur la connexion réutilisée du pool', async () => {
    const a = await creerBoutique(); await creerProduit(a.id);
    const pid = await withBoutique(a.id, async tx => {
      const [r] = await tx.$queryRaw`SELECT pg_backend_pid() AS pid`;
      return r.pid;
    });
    let memeConnexion = false;
    for (let i = 0; i < 20; i++) {
      const [r] = await prismaAdmin.$queryRaw`
        SELECT pg_backend_pid() AS pid, current_user AS u, current_setting('app.boutique_id', true) AS b`;
      if (r.pid === pid) memeConnexion = true;
      expect(r.u).not.toBe('app_user');
      expect(r.b || '').toBe('');
      // Une transaction suivante en app_user sans contexte ne voit rien.
      const n = await prismaAdmin.$transaction(async tx => {
        await tx.$executeRawUnsafe('SET LOCAL ROLE app_user');
        return tx.produit.count();
      });
      expect(n).toBe(0);
    }
    expect(memeConnexion).toBe(true);
  });

  test('une erreur dans fn annule la transaction', async () => {
    const a = await creerBoutique();
    await expect(withBoutique(a.id, async tx => {
      await tx.produit.create({ data: { boutique_id: a.id, nom: 'X', slug: 'x', prix: 1n } });
      throw new Error('boom');
    })).rejects.toThrow('boom');
    expect(await prismaAdmin.produit.count()).toBe(0);
  });
});

describe('promotions', () => {
  const debut = new Date('2026-12-20T00:00:00Z');
  const fin = new Date('2026-12-30T00:00:00Z');
  const donnees = (boutiqueId, extra = {}) => ({
    boutique_id: boutiqueId, titre: 'Fêtes', pourcentage: 20, portee: 'boutique', debut, fin, ...extra,
  });

  test('withBoutique(A) ne voit que les promotions et lignes de A', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const pa = await creerProduit(a.id); const pb = await creerProduit(b.id);
    const promoA = await prismaAdmin.promotion.create({ data: donnees(a.id, { portee: 'produits' }) });
    const promoB = await prismaAdmin.promotion.create({ data: donnees(b.id, { portee: 'produits' }) });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: promoA.id, produit_id: pa.id, boutique_id: a.id } });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: promoB.id, produit_id: pb.id, boutique_id: b.id } });
    const res = await withBoutique(a.id, async tx => ({
      promotions: await tx.promotion.findMany(), lignes: await tx.promotionProduit.findMany(),
    }));
    expect(res.promotions.map(p => p.id)).toEqual([promoA.id]);
    expect(res.lignes.map(l => l.produit_id)).toEqual([pa.id]);
  });

  test('withBoutique(A) ne peut pas créer une promotion pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    await expect(withBoutique(a.id, tx => tx.promotion.create({ data: donnees(b.id) })))
      .rejects.toThrow(/row-level security/);
    expect(await prismaAdmin.promotion.count()).toBe(0);
  });

  test('withBoutique(A) ne peut pas créer une ligne promotion_produits pour B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const pb = await creerProduit(b.id);
    const promoB = await prismaAdmin.promotion.create({ data: donnees(b.id, { portee: 'produits' }) });
    await expect(withBoutique(a.id, tx => tx.promotionProduit.create({
      data: { promotion_id: promoB.id, produit_id: pb.id, boutique_id: b.id },
    }))).rejects.toThrow(/row-level security/);
    expect(await prismaAdmin.promotionProduit.count()).toBe(0);
  });

  test('withBoutique(A) ne peut ni modifier ni supprimer la promotion de B', async () => {
    const a = await creerBoutique(); const b = await creerBoutique();
    const promoB = await prismaAdmin.promotion.create({ data: donnees(b.id) });
    const maj = await withBoutique(a.id, tx => tx.promotion.updateMany({ where: { id: promoB.id }, data: { titre: 'Piratée' } }));
    const sup = await withBoutique(a.id, tx => tx.promotion.deleteMany({ where: { id: promoB.id } }));
    expect([maj.count, sup.count]).toEqual([0, 0]);
    expect((await prismaAdmin.promotion.findUnique({ where: { id: promoB.id } })).titre).toBe('Fêtes');
  });

  test('CHECK : pourcentage hors 5-90 ou fin <= debut rejetés', async () => {
    const a = await creerBoutique();
    await expect(prismaAdmin.promotion.create({ data: donnees(a.id, { pourcentage: 4 }) })).rejects.toThrow();
    await expect(prismaAdmin.promotion.create({ data: donnees(a.id, { pourcentage: 91 }) })).rejects.toThrow();
    await expect(prismaAdmin.promotion.create({ data: donnees(a.id, { fin: debut }) })).rejects.toThrow();
    await expect(prismaAdmin.promotion.create({ data: donnees(a.id, { fin: new Date('2026-12-19T00:00:00Z') }) })).rejects.toThrow();
    expect(await prismaAdmin.promotion.count()).toBe(0);
    await prismaAdmin.promotion.create({ data: donnees(a.id, { pourcentage: 5 }) });
    await prismaAdmin.promotion.create({ data: donnees(a.id, { pourcentage: 90 }) });
  });

  test('CHECK formules : promo_pourcentage hors 5-90 rejeté', async () => {
    const f = await prismaAdmin.formule.findFirst();
    await expect(prismaAdmin.formule.update({ where: { id: f.id }, data: { promo_pourcentage: 3 } })).rejects.toThrow();
    await prismaAdmin.formule.update({ where: { id: f.id }, data: { promo_pourcentage: 10 } });
  });

  test('supprimer une catégorie met promotions.categorie_id à NULL ; supprimer un produit retire sa ligne', async () => {
    const a = await creerBoutique();
    const cat = await creerCategorie(a.id);
    const p = await creerProduit(a.id);
    const promoC = await prismaAdmin.promotion.create({ data: donnees(a.id, { portee: 'categorie', categorie_id: cat.id }) });
    const promoP = await prismaAdmin.promotion.create({ data: donnees(a.id, { portee: 'produits' }) });
    await prismaAdmin.promotionProduit.create({ data: { promotion_id: promoP.id, produit_id: p.id, boutique_id: a.id } });
    await prismaAdmin.categorie.delete({ where: { id: cat.id } });
    expect((await prismaAdmin.promotion.findUnique({ where: { id: promoC.id } })).categorie_id).toBeNull();
    await prismaAdmin.produit.delete({ where: { id: p.id } });
    expect(await prismaAdmin.promotionProduit.count()).toBe(0);
    await prismaAdmin.promotion.delete({ where: { id: promoP.id } });
  });
});
