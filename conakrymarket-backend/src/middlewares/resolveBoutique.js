// Résolution de la boutique courante : par slug (vitrine publique) ou par propriétaire (back-office).
const { prismaAdmin } = require('../core/db/admin');
const { AppError } = require('../core/errors');

const introuvable = () => new AppError('Boutique introuvable.', 404, 'BOUTIQUE_INTROUVABLE');

async function resolveBoutiqueFromSlug(req, res, next) {
  try {
    const boutique = await prismaAdmin.boutique.findUnique({ where: { slug: String(req.params.slug) } });
    if (!boutique) return next(introuvable());
    req.boutique = boutique;
    return next();
  } catch (err) {
    return next(err);
  }
}

// À placer après protect + authorize('marchand').
async function resolveBoutiqueFromUser(req, res, next) {
  try {
    const boutique = await prismaAdmin.boutique.findFirst({ where: { proprietaire_id: req.user.id } });
    if (!boutique) return next(introuvable());
    req.boutique = boutique;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { resolveBoutiqueFromSlug, resolveBoutiqueFromUser };
