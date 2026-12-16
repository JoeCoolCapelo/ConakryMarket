// Lecture de la promo vendeur active d'une boutique (sous `tx`, donc sous RLS).
const { estActive } = require('./prix');

// Renvoie la promo active qui couvre encore quelque chose, ou null.
// Une promo « catégorie » dont la catégorie a été supprimée, ou « produits » dont tous
// les produits ont été supprimés, est considérée comme terminée.
async function lirePromoActive(tx, boutiqueId, maintenant = new Date()) {
  const candidates = await tx.promotion.findMany({
    where: { boutique_id: boutiqueId, actif: true, debut: { lte: maintenant }, fin: { gt: maintenant } },
    orderBy: [{ debut: 'asc' }, { id: 'asc' }],
    include: {
      categorie: { select: { nom: true, slug: true } },
      produits: { select: { produit_id: true } },
    },
  });
  for (const p of candidates) {
    if (!estActive(p, maintenant)) continue;
    const produit_ids = p.produits.map((l) => l.produit_id);
    if (p.portee === 'categorie' && (!p.categorie_id || !p.categorie)) continue;
    if (p.portee === 'produits' && produit_ids.length === 0) continue;
    return {
      id: p.id,
      titre: p.titre,
      pourcentage: p.pourcentage,
      portee: p.portee,
      categorie_id: p.categorie_id,
      categorie: p.categorie ? { nom: p.categorie.nom, slug: p.categorie.slug } : null,
      produit_ids,
      fin: p.fin,
    };
  }
  return null;
}

module.exports = { lirePromoActive };
