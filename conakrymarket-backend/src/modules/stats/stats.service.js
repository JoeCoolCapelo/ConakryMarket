// Statistiques du dashboard marchand : agrégations SQL sous withBoutique (RLS), filtrées en plus
// sur boutique_id. Chiffre d'affaires = commandes payées et livrées. Montants en BigInt.
const { withBoutique } = require('../../core/db/tenant');

const STATUTS = ['nouvelle', 'confirmee', 'payee', 'livree', 'annulee'];
const STOCK_CRITIQUE = 5;

// Mois calendaires UTC (Conakry = UTC+0) : [début du premier mois, mois 'AAAA-MM' en ordre croissant].
function fenetreMois(mois, maintenant = new Date()) {
  const y = maintenant.getUTCFullYear();
  const m = maintenant.getUTCMonth();
  const debut = new Date(Date.UTC(y, m - (mois - 1), 1));
  const cles = [];
  for (let i = 0; i < mois; i += 1) {
    cles.push(new Date(Date.UTC(y, m - (mois - 1) + i, 1)).toISOString().slice(0, 7));
  }
  return { debut, cles };
}

async function lire(boutique, mois) {
  const b = boutique.id;
  const { debut, cles } = fenetreMois(mois);
  return withBoutique(b, async (tx) => {
    const [parStatut, nbClients, nbProduits, caTotal, evolution, parCategorie, parVille, top, critique] = await Promise.all([
      tx.commande.groupBy({ by: ['statut'], where: { boutique_id: b }, _count: { _all: true } }),
      tx.clientBoutique.count({ where: { boutique_id: b } }),
      tx.produit.count({ where: { boutique_id: b } }),
      tx.$queryRaw`SELECT COALESCE(SUM(montant_total), 0)::bigint AS ca FROM commandes WHERE boutique_id = ${b}::uuid AND statut IN ('payee', 'livree')`,
      tx.$queryRaw`SELECT to_char(cree_le AT TIME ZONE 'UTC', 'YYYY-MM') AS mois, SUM(montant_total)::bigint AS ca, COUNT(*)::int AS nb
        FROM commandes WHERE boutique_id = ${b}::uuid AND statut IN ('payee', 'livree') AND cree_le >= ${debut}::timestamptz
        GROUP BY 1`,
      tx.$queryRaw`SELECT CASE WHEN ca.produit_id IS NULL THEN 'Produit supprimé' ELSE COALESCE(cat.nom, 'Sans catégorie') END AS categorie,
          SUM(ca.sous_total)::bigint AS ca
        FROM commande_articles ca
        JOIN commandes c ON c.id = ca.commande_id AND c.boutique_id = ca.boutique_id
        LEFT JOIN produits p ON p.id = ca.produit_id AND p.boutique_id = ca.boutique_id
        LEFT JOIN categories cat ON cat.id = p.categorie_id AND cat.boutique_id = p.boutique_id
        WHERE ca.boutique_id = ${b}::uuid AND c.statut IN ('payee', 'livree')
        GROUP BY 1 ORDER BY 2 DESC, 1`,
      // Villes regroupées sans casse ni espaces de bord ; affichage en initcap (« conakry » → « Conakry »).
      tx.$queryRaw`SELECT COALESCE(initcap(NULLIF(lower(btrim(client_ville)), '')), 'Non précisée') AS ville, SUM(montant_total)::bigint AS ca
        FROM commandes WHERE boutique_id = ${b}::uuid AND statut IN ('payee', 'livree')
        GROUP BY 1 ORDER BY 2 DESC, 1`,
      tx.$queryRaw`SELECT ca.nom AS nom, SUM(ca.quantite)::int AS quantite, SUM(ca.sous_total)::bigint AS ca
        FROM commande_articles ca
        JOIN commandes c ON c.id = ca.commande_id AND c.boutique_id = ca.boutique_id
        WHERE ca.boutique_id = ${b}::uuid AND c.statut IN ('payee', 'livree')
        GROUP BY ca.nom ORDER BY 2 DESC, 3 DESC, 1 LIMIT 5`,
      tx.produit.findMany({
        where: { boutique_id: b, actif: true, stock: { lt: STOCK_CRITIQUE } },
        orderBy: [{ stock: 'asc' }, { nom: 'asc' }], take: 20, select: { id: true, nom: true, stock: true },
      }),
    ]);

    const commandes_par_statut = Object.fromEntries(STATUTS.map((s) => [s, 0]));
    for (const g of parStatut) commandes_par_statut[g.statut] = g._count._all;
    const parMois = new Map(evolution.map((r) => [r.mois, r]));

    return {
      resume: { chiffre_affaires: caTotal[0].ca, commandes_par_statut, nb_clients: nbClients, nb_produits: nbProduits },
      evolution_mensuelle: cles.map((m) => ({
        mois: m, chiffre_affaires: parMois.get(m)?.ca ?? 0n, nb_commandes: parMois.get(m)?.nb ?? 0,
      })),
      ca_par_categorie: parCategorie.map((r) => ({ categorie: r.categorie, chiffre_affaires: r.ca })),
      ca_par_ville: parVille.map((r) => ({ ville: r.ville, chiffre_affaires: r.ca })),
      top_produits: top.map((r) => ({ nom: r.nom, quantite: r.quantite, chiffre_affaires: r.ca })),
      stock_critique: critique,
    };
  });
}

module.exports = { lire, fenetreMois };
