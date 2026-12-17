// Aperçu public d'une boutique pour les balises Open Graph (partage de liens).
const { prismaAdmin } = require('../../core/db/admin');
const { validerSlug } = require('../boutiques/slug');
const { evaluerDisponibilite, INCLURE_PROPRIETAIRE } = require('../../middlewares/gardeVitrine');

// → { nom, description, image } ou null (boutique inconnue ou indisponible, même règle que la vitrine).
async function apercuBoutique(slug) {
  if (validerSlug(String(slug)).code === 'SLUG_INVALIDE') return null;
  const trouvee = await prismaAdmin.boutique.findUnique({ where: { slug: String(slug) }, include: INCLURE_PROPRIETAIRE });
  if (!trouvee) return null;
  const { boutique, disponible } = await evaluerDisponibilite(trouvee);
  if (!disponible) return null;
  return {
    nom: boutique.nom,
    description: boutique.description || `Commandez en ligne chez ${boutique.nom}`,
    image: boutique.logo_url || boutique.banniere_url || null,
  };
}

module.exports = { apercuBoutique };
