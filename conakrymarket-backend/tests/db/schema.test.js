const { prismaAdmin } = require('../../src/core/db/admin');
const { creerBoutique, creerProduit, creerCategorie, creerMoyenPaiement } = require('../helpers/factories');

afterAll(async () => {
  await prismaAdmin.$disconnect();
});

test('RLS activée sur toutes les tables tenant', async () => {
  const rows = await prismaAdmin.$queryRaw`
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relrowsecurity AND c.relkind = 'r' AND n.nspname = 'public'`;
  expect(rows.map(r => r.relname).sort()).toEqual(['abonnements','avis','boutiques','categories','clients_boutique',
    'commande_articles','commande_historique','commandes','formules','moyens_paiement','notifications','produits','promotion_produits','promotions','reglages_plateforme']);
});

test('notifications : colonnes de la file et mot_de_passe_modifie_le', async () => {
  const cols = async (table) => (await prismaAdmin.$queryRaw`
    SELECT column_name FROM information_schema.columns WHERE table_name = ${table}`).map((r) => r.column_name);
  const n = await cols('notifications');
  for (const c of ['destinataire_email', 'destinataire_utilisateur_id', 'destinataire_role', 'cle_unicite',
    'contenu_html', 'sensible', 'prochain_essai_le', 'verrouille_jusqu_a', 'envoye_le']) expect(n).toContain(c);
  expect(n).not.toContain('destinataire');
  expect(await cols('utilisateurs')).toContain('mot_de_passe_modifie_le');
});

test('le rôle app_user ne contourne pas la RLS', async () => {
  const [r] = await prismaAdmin.$queryRaw`SELECT rolbypassrls FROM pg_roles WHERE rolname='app_user'`;
  expect(r.rolbypassrls).toBe(false);
});

test("app_user ne peut modifier que les colonnes de réglages d'une boutique", async () => {
  const droit = async (colonne) => {
    const [r] = await prismaAdmin.$queryRaw`
      SELECT has_column_privilege('app_user', 'boutiques', ${colonne}, 'UPDATE') AS ok`;
    return r.ok;
  };
  for (const col of ['nom', 'slug', 'logo_url', 'couleur_principale', 'prochain_numero_commande', 'modifie_le']) {
    expect([col, await droit(col)]).toEqual([col, true]);
  }
  for (const col of ['id', 'proprietaire_id', 'statut', 'bloquee_par_admin', 'formule_id',
    'date_fin_essai', 'date_fin_abonnement', 'cree_le']) {
    expect([col, await droit(col)]).toEqual([col, false]);
  }
});

describe('clés étrangères intra-boutique', () => {
  let boutiqueA;
  let boutiqueB;

  beforeAll(async () => {
    const proprio = await prismaAdmin.utilisateur.create({
      data: { nom: 'FK', email: `fk-${Date.now()}@test.local`, mot_de_passe_hash: 'x' },
    });
    const suffixe = Date.now();
    boutiqueA = await prismaAdmin.boutique.create({
      data: { slug: `fk-a-${suffixe}`, nom: 'A', proprietaire_id: proprio.id },
    });
    boutiqueB = await prismaAdmin.boutique.create({
      data: { slug: `fk-b-${suffixe}`, nom: 'B', proprietaire_id: proprio.id },
    });
  });

  afterAll(async () => {
    const ids = [boutiqueA?.id, boutiqueB?.id].filter(Boolean);
    const proprioIds = [boutiqueA?.proprietaire_id].filter(Boolean);
    await prismaAdmin.boutique.deleteMany({ where: { id: { in: ids } } });
    await prismaAdmin.utilisateur.deleteMany({ where: { id: { in: proprioIds } } });
  });

  test("un produit de la boutique A ne peut pas référencer une catégorie de la boutique B", async () => {
    const categorieB = await prismaAdmin.categorie.create({
      data: { boutique_id: boutiqueB.id, nom: 'Cat B', slug: 'cat-b' },
    });
    await expect(prismaAdmin.$executeRaw`
      INSERT INTO produits (id, boutique_id, categorie_id, nom, slug, prix, modifie_le)
      VALUES (gen_random_uuid(), ${boutiqueA.id}::uuid, ${categorieB.id}::uuid, 'P', 'p', 1000, now())`)
      .rejects.toThrow(/foreign key/i);
  });

  test('une catégorie de la même boutique est acceptée', async () => {
    const categorieA = await prismaAdmin.categorie.create({
      data: { boutique_id: boutiqueA.id, nom: 'Cat A', slug: 'cat-a' },
    });
    const produit = await prismaAdmin.produit.create({
      data: { boutique_id: boutiqueA.id, categorie_id: categorieA.id, nom: 'P', slug: 'p-ok', prix: 1000n },
    });
    expect(produit.categorie_id).toBe(categorieA.id);
  });
});

test('avis.cree_le est renseignée par défaut ; fabriques catégorie et moyen de paiement', async () => {
  const boutique = await creerBoutique();
  try {
    const categorie = await creerCategorie(boutique.id);
    const moyen = await creerMoyenPaiement(boutique.id);
    expect(moyen).toMatchObject({ type: 'orange_money', numero: '+224620000000', actif: true });
    const produit = await creerProduit(boutique.id, { categorie_id: categorie.id });
    expect(produit.categorie_id).toBe(categorie.id);
    const commande = await prismaAdmin.commande.create({
      data: { boutique_id: boutique.id, numero: 1, jeton_suivi: `jeton-${boutique.id}`, client_nom: 'C',
        client_telephone: '+224621234567', montant_total: 10000n, mode_paiement: 'especes_livraison' },
    });
    const avis = await prismaAdmin.avis.create({
      data: { boutique_id: boutique.id, produit_id: produit.id, commande_id: commande.id, nom_client: 'C', note: 5 },
    });
    expect(avis.cree_le).toBeInstanceOf(Date);
  } finally {
    await prismaAdmin.boutique.deleteMany({ where: { id: boutique.id } });
    await prismaAdmin.utilisateur.deleteMany({ where: { id: boutique.proprietaire_id } });
  }
});
