// Produits de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const images = require('../../core/images');
const { slugLocalLibre } = require('../../core/slugLocal');
const { produitsVisiblesWhere } = require('../vitrine/catalogue.service');
const { MESSAGE_PRIX_BARRE } = require('./produit.validation');

const introuvable = () => new AppError('Produit introuvable.', 404, 'PRODUIT_INTROUVABLE');

const forme = (p, visible) => ({
  id: p.id, nom: p.nom, slug: p.slug, description: p.description, prix: p.prix, prix_barre: p.prix_barre,
  stock: p.stock, categorie_id: p.categorie_id, images: p.images, caracteristiques: p.caracteristiques,
  actif: p.actif, mis_en_avant: p.mis_en_avant, note_moyenne: p.note_moyenne,
  cree_le: p.cree_le, modifie_le: p.modifie_le, visible_en_vitrine: visible,
});

function verifierImages(boutique, donnees) {
  if (donnees.images && !donnees.images.every((u) => images.estImageDeLaBoutique(u, boutique.id))) {
    throw new AppError('Image invalide : utilisez une image téléversée pour cette boutique.', 400, 'IMAGE_INVALIDE');
  }
}

async function verifierCategorie(tx, boutique, categorieId) {
  if (!categorieId) return;
  const c = await tx.categorie.findFirst({ where: { id: categorieId, boutique_id: boutique.id }, select: { id: true } });
  if (!c) throw new AppError('Catégorie introuvable.', 400, 'CATEGORIE_INTROUVABLE');
}

// Ids parmi `ids` visibles en vitrine (actifs et dans la limite de la formule).
async function idsVisibles(tx, boutique, ids) {
  if (ids.length === 0) return new Set();
  const visibles = await produitsVisiblesWhere(tx, boutique);
  const lignes = await tx.produit.findMany({ where: { AND: [visibles, { id: { in: ids } }] }, select: { id: true } });
  return new Set(lignes.map((l) => l.id));
}

async function lister(boutique, q) {
  return withBoutique(boutique.id, async (tx) => {
    const where = { boutique_id: boutique.id };
    if (q.q) where.nom = { contains: q.q, mode: 'insensitive' };
    if (q.categorie_id) where.categorie_id = q.categorie_id;
    if (q.actif !== undefined) where.actif = q.actif;
    const [lignes, total] = await Promise.all([
      tx.produit.findMany({
        where, orderBy: [{ cree_le: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.par_page, take: q.par_page,
      }),
      tx.produit.count({ where }),
    ]);
    const visibles = await idsVisibles(tx, boutique, lignes.map((p) => p.id));
    return { produits: lignes.map((p) => forme(p, visibles.has(p.id))), total, page: q.page, par_page: q.par_page };
  });
}

async function lire(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    const p = await tx.produit.findFirst({ where: { id, boutique_id: boutique.id } });
    if (!p) throw introuvable();
    return { produit: forme(p, (await idsVisibles(tx, boutique, [p.id])).has(p.id)) };
  });
}

async function creer(boutique, donnees) {
  verifierImages(boutique, donnees);
  return withBoutique(boutique.id, async (tx) => {
    // Verrou de ligne : sérialise les créations concurrentes de cette boutique avant le décompte.
    await tx.$queryRaw`SELECT id FROM boutiques WHERE id = ${boutique.id}::uuid FOR UPDATE`;
    const courante = await tx.boutique.findUnique({ where: { id: boutique.id }, select: { formule_id: true } });
    const formule = courante.formule_id ? await tx.formule.findUnique({ where: { id: courante.formule_id } }) : null;
    if (formule && formule.max_produits !== null) {
      const nb = await tx.produit.count({ where: { boutique_id: boutique.id } });
      if (nb >= formule.max_produits) {
        throw new AppError(
          `Votre formule permet ${formule.max_produits} produits. Passez à une formule supérieure pour en ajouter.`,
          403, 'LIMITE_FORMULE', { max_produits: formule.max_produits }
        );
      }
    }
    await verifierCategorie(tx, boutique, donnees.categorie_id);
    const slug = await slugLocalLibre(tx, 'produit', boutique.id, donnees.nom);
    const p = await tx.produit.create({ data: { ...donnees, slug, boutique_id: boutique.id } });
    const visibles = await idsVisibles(tx, { ...boutique, formule_id: courante.formule_id }, [p.id]);
    return { produit: forme(p, visibles.has(p.id)) };
  });
}

async function modifier(boutique, id, donnees) {
  verifierImages(boutique, donnees);
  return withBoutique(boutique.id, async (tx) => {
    const existant = await tx.produit.findFirst({ where: { id, boutique_id: boutique.id } });
    if (!existant) throw introuvable();
    // Règle du prix barré contre la valeur finale (fusion avec la ligne en base).
    const prix = donnees.prix !== undefined ? donnees.prix : existant.prix;
    const prixBarre = donnees.prix_barre !== undefined ? donnees.prix_barre : existant.prix_barre;
    if (prixBarre !== null && prixBarre <= prix) throw new AppError('Données invalides', 400, 'VALIDATION', [{ champ: 'body.prix_barre', message: MESSAGE_PRIX_BARRE }]);
    await verifierCategorie(tx, boutique, donnees.categorie_id);
    await tx.produit.updateMany({ where: { id, boutique_id: boutique.id }, data: donnees });
    const p = await tx.produit.findFirst({ where: { id, boutique_id: boutique.id } });
    return { produit: forme(p, (await idsVisibles(tx, boutique, [id])).has(id)) };
  });
}

async function supprimer(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    // Verrou de ligne d'abord : une création de commande concurrente (FOR KEY SHARE via la FK)
    // est attendue, puis ses lignes sont vues par l'UPDATE qui suit (sinon FK 500 au DELETE).
    const verrouille = await tx.$queryRaw`SELECT id FROM produits WHERE id = ${id}::uuid AND boutique_id = ${boutique.id}::uuid FOR UPDATE`;
    if (verrouille.length === 0) throw introuvable();
    // FK NoAction : détacher explicitement les lignes de commande (qui gardent nom et prix).
    await tx.commandeArticle.updateMany({ where: { boutique_id: boutique.id, produit_id: id }, data: { produit_id: null } });
    await tx.produit.deleteMany({ where: { id, boutique_id: boutique.id } });
  });
}

module.exports = { lister, lire, creer, modifier, supprimer };
