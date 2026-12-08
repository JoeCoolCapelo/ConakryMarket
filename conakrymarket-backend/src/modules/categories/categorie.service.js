// Catégories de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const images = require('../../core/images');
const { slugLocalLibre } = require('../../core/slugLocal');

const introuvable = () => new AppError('Catégorie introuvable.', 404, 'CATEGORIE_INTROUVABLE');

const forme = (c, nbProduits) => ({
  id: c.id, nom: c.nom, slug: c.slug, ordre: c.ordre, image_url: c.image_url, nb_produits: nbProduits,
});

function verifierImage(boutique, donnees) {
  if (donnees.image_url && !images.estImageDeLaBoutique(donnees.image_url, boutique.id)) {
    throw new AppError('Image invalide : utilisez une image téléversée pour cette boutique.', 400, 'IMAGE_INVALIDE');
  }
}

const compter = (tx, boutiqueId, id) => tx.produit.count({ where: { boutique_id: boutiqueId, categorie_id: id } });

function lister(boutique) {
  return withBoutique(boutique.id, async (tx) => {
    const categories = await tx.categorie.findMany({
      where: { boutique_id: boutique.id },
      orderBy: [{ ordre: 'asc' }, { nom: 'asc' }],
      include: { _count: { select: { produits: true } } },
    });
    return { categories: categories.map((c) => forme(c, c._count.produits)) };
  });
}

async function creer(boutique, donnees) {
  verifierImage(boutique, donnees);
  return withBoutique(boutique.id, async (tx) => {
    const slug = await slugLocalLibre(tx, 'categorie', boutique.id, donnees.nom);
    const categorie = await tx.categorie.create({ data: { ...donnees, slug, boutique_id: boutique.id } });
    return { categorie: forme(categorie, 0) };
  });
}

async function modifier(boutique, id, donnees) {
  verifierImage(boutique, donnees);
  return withBoutique(boutique.id, async (tx) => {
    const { count } = await tx.categorie.updateMany({ where: { id, boutique_id: boutique.id }, data: donnees });
    if (count === 0) throw introuvable();
    const categorie = await tx.categorie.findFirst({ where: { id, boutique_id: boutique.id } });
    return { categorie: forme(categorie, await compter(tx, boutique.id, id)) };
  });
}

async function supprimer(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    const existante = await tx.categorie.findFirst({ where: { id, boutique_id: boutique.id }, select: { id: true } });
    if (!existante) throw introuvable();
    // Verrou des produits dans un ordre stable (id) : évite les interblocages avec les créations de commande.
    await tx.$queryRaw`SELECT id FROM produits WHERE boutique_id = ${boutique.id}::uuid AND categorie_id = ${id}::uuid ORDER BY id FOR UPDATE`;
    // FK NoAction : détacher explicitement les produits avant de supprimer la catégorie.
    await tx.produit.updateMany({ where: { boutique_id: boutique.id, categorie_id: id }, data: { categorie_id: null } });
    await tx.categorie.deleteMany({ where: { id, boutique_id: boutique.id } });
  });
}

module.exports = { lister, creer, modifier, supprimer };
