// Modération des avis de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');

const introuvable = () => new AppError('Avis introuvable.', 404, 'AVIS_INTROUVABLE');

const forme = (a) => ({
  id: a.id, produit: { id: a.produit.id, nom: a.produit.nom }, nom_client: a.nom_client, note: a.note,
  commentaire: a.commentaire, masque: a.masque, cree_le: a.cree_le,
});
const INCLUDE_PRODUIT = { produit: { select: { id: true, nom: true } } };

async function lister(boutique, q) {
  return withBoutique(boutique.id, async (tx) => {
    const where = { boutique_id: boutique.id };
    if (q.produit_id) where.produit_id = q.produit_id;
    if (q.masque !== undefined) where.masque = q.masque;
    const [lignes, total] = await Promise.all([
      tx.avis.findMany({
        where, include: INCLUDE_PRODUIT, orderBy: [{ cree_le: 'desc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.par_page, take: q.par_page,
      }),
      tx.avis.count({ where }),
    ]);
    return { avis: lignes.map(forme), total, page: q.page, par_page: q.par_page };
  });
}

// Masque ou démasque un avis, puis recalcule la note du produit (avis non masqués ; 0 sans avis).
// Le verrou sur le produit sérialise ce recalcul avec les dépôts d'avis concurrents.
async function modifierMasque(boutique, id, masque) {
  return withBoutique(boutique.id, async (tx) => {
    const b = boutique.id;
    const existant = await tx.avis.findFirst({ where: { id, boutique_id: b }, select: { produit_id: true } });
    if (!existant) throw introuvable();
    const p = existant.produit_id;
    await tx.$queryRaw`SELECT id FROM produits WHERE id = ${p}::uuid AND boutique_id = ${b}::uuid FOR UPDATE`;
    const { count } = await tx.avis.updateMany({ where: { id, boutique_id: b }, data: { masque } });
    if (count !== 1) throw introuvable();
    const { _avg } = await tx.avis.aggregate({
      where: { boutique_id: b, produit_id: p, masque: false }, _avg: { note: true },
    });
    const note_moyenne = _avg.note ?? 0;
    await tx.produit.updateMany({ where: { id: p, boutique_id: b }, data: { note_moyenne } });
    const avis = await tx.avis.findFirst({ where: { id, boutique_id: b }, include: INCLUDE_PRODUIT });
    return { avis: forme(avis), note_moyenne };
  });
}

module.exports = { lister, modifierMasque };
