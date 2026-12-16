// Catalogue public d'une boutique (lecture seule, sous RLS via withBoutique).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { nomPublic } = require('./affichage');
const { lirePromoActive } = require('../promotions/promoActive');
const { prixEffectif, prixReduit, couvre } = require('../promotions/prix');

// Clause `where` des produits visibles en vitrine. Si la formule limite le nombre de
// produits, seuls les plus anciens produits actifs restent visibles (spec §6.5).
async function produitsVisiblesWhere(tx, boutique) {
  const where = { boutique_id: boutique.id, actif: true };
  const formule = boutique.formule_id
    ? await tx.formule.findUnique({ where: { id: boutique.formule_id } })
    : null;
  if (formule && formule.max_produits !== null && formule.max_produits !== undefined) {
    const gardes = await tx.produit.findMany({
      where: { boutique_id: boutique.id, actif: true },
      orderBy: [{ cree_le: 'asc' }, { id: 'asc' }],
      take: formule.max_produits,
      select: { id: true },
    });
    where.id = { in: gardes.map((p) => p.id) };
  }
  return where;
}

async function listerCategories(boutique) {
  return withBoutique(boutique.id, async (tx) => {
    const visibles = await produitsVisiblesWhere(tx, boutique);
    const [categories, groupes] = await Promise.all([
      tx.categorie.findMany({
        where: { boutique_id: boutique.id },
        orderBy: [{ ordre: 'asc' }, { nom: 'asc' }],
      }),
      tx.produit.groupBy({ by: ['categorie_id'], where: visibles, _count: { _all: true } }),
    ]);
    const compte = new Map(groupes.map((g) => [g.categorie_id, g._count._all]));
    return {
      categories: categories.map((c) => ({
        id: c.id, nom: c.nom, slug: c.slug, image_url: c.image_url, nb_produits: compte.get(c.id) || 0,
      })),
    };
  });
}

const carte = (p, promo) => ({
  id: p.id,
  nom: p.nom,
  slug: p.slug,
  prix: p.prix,
  prix_barre: p.prix_barre,
  ...prixEffectif(p, promo),
  image: p.images && p.images.length ? p.images[0] : null,
  note_moyenne: p.note_moyenne,
  en_stock: p.stock > 0,
});

const TRIS = {
  recent: [{ cree_le: 'desc' }, { id: 'asc' }],
  prix_asc: [{ prix: 'asc' }, { id: 'asc' }],
  prix_desc: [{ prix: 'desc' }, { id: 'asc' }],
};

async function listerProduits(boutique, q) {
  return withBoutique(boutique.id, async (tx) => {
    let where = await produitsVisiblesWhere(tx, boutique);
    const promo = await lirePromoActive(tx, boutique.id);
    if (q.categorie) {
      const cat = await tx.categorie.findFirst({
        where: { boutique_id: boutique.id, slug: q.categorie }, select: { id: true },
      });
      if (!cat) return { produits: [], total: 0, page: q.page, par_page: q.par_page };
      where.categorie_id = cat.id;
    }
    if (q.q) where.nom = { contains: q.q, mode: 'insensitive' };
    if (q.prix_min !== undefined || q.prix_max !== undefined) {
      where.prix = {};
      if (q.prix_min !== undefined) where.prix.gte = BigInt(q.prix_min);
      if (q.prix_max !== undefined) where.prix.lte = BigInt(q.prix_max);
    }
    if (q.mis_en_avant !== undefined) where.mis_en_avant = q.mis_en_avant;
    if (q.promo) {
      // Seuls les produits réellement réduits : portée de la promo, puis prix réductible.
      if (!promo) return { produits: [], total: 0, page: q.page, par_page: q.par_page };
      const candidats = await tx.produit.findMany({ where, select: { id: true, prix: true, categorie_id: true } });
      const ids = candidats
        .filter((c) => couvre(promo, c) && prixReduit(c.prix, promo.pourcentage) !== null)
        .map((c) => c.id);
      where = { AND: [where, { id: { in: ids } }] };
    }
    const [lignes, total] = await Promise.all([
      tx.produit.findMany({
        where, orderBy: TRIS[q.tri], skip: (q.page - 1) * q.par_page, take: q.par_page,
      }),
      tx.produit.count({ where }),
    ]);
    return { produits: lignes.map((l) => carte(l, promo)), total, page: q.page, par_page: q.par_page };
  });
}

const introuvable = () => new AppError('Produit introuvable.', 404, 'PRODUIT_INTROUVABLE');

async function trouverProduitVisible(tx, boutique, produitSlug) {
  const where = await produitsVisiblesWhere(tx, boutique);
  return tx.produit.findFirst({ where: { ...where, slug: produitSlug } });
}

async function lireProduit(boutique, produitSlug) {
  return withBoutique(boutique.id, async (tx) => {
    const p = await trouverProduitVisible(tx, boutique, produitSlug);
    if (!p) throw introuvable();
    const [nb_avis, categorie, promo] = await Promise.all([
      tx.avis.count({ where: { boutique_id: boutique.id, produit_id: p.id, masque: false } }),
      p.categorie_id
        ? tx.categorie.findFirst({ where: { boutique_id: boutique.id, id: p.categorie_id } })
        : null,
      lirePromoActive(tx, boutique.id),
    ]);
    return {
      produit: {
        id: p.id, nom: p.nom, slug: p.slug, prix: p.prix, prix_barre: p.prix_barre,
        ...prixEffectif(p, promo),
        images: p.images, description: p.description, caracteristiques: p.caracteristiques,
        stock: p.stock, en_stock: p.stock > 0, note_moyenne: p.note_moyenne, nb_avis,
        categorie: categorie ? { nom: categorie.nom, slug: categorie.slug } : null,
      },
    };
  });
}

async function listerAvis(boutique, produitSlug, q) {
  return withBoutique(boutique.id, async (tx) => {
    const p = await trouverProduitVisible(tx, boutique, produitSlug);
    if (!p) throw introuvable();
    const where = { boutique_id: boutique.id, produit_id: p.id, masque: false };
    const [lignes, total] = await Promise.all([
      tx.avis.findMany({
        where,
        orderBy: [{ cree_le: 'desc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.par_page,
        take: q.par_page,
        select: { nom_client: true, note: true, commentaire: true, cree_le: true },
      }),
      tx.avis.count({ where }),
    ]);
    return { avis: lignes.map((a) => ({ ...a, nom_client: nomPublic(a.nom_client) })), total, page: q.page, par_page: q.par_page };
  });
}

module.exports = { produitsVisiblesWhere, listerCategories, listerProduits, lireProduit, listerAvis };
