// Slugs locaux à une boutique (catégories, produits) : unicité (boutique_id, slug).
// Reçoit le client de transaction (withBoutique) ; aucune requête hors tx.
const { slugifier } = require('../modules/boutiques/slug');

const LONGUEUR_MAX = 80;
const BASES_PAR_DEFAUT = { categorie: 'categorie', produit: 'produit' };
const TENTATIVES_MAX = 1000;

const sansTiretsExtremes = (s) => s.replace(/^-+|-+$/g, '');

// Essaie `base`, puis `base-2`, `base-3`… en une seule requête startsWith.
async function slugLocalLibre(tx, modele, boutiqueId, texte) {
  if (!BASES_PAR_DEFAUT[modele]) throw new Error(`Modèle inconnu : ${modele}`);
  const racine = sansTiretsExtremes(slugifier(texte).slice(0, LONGUEUR_MAX)) || BASES_PAR_DEFAUT[modele];
  // 80 - 5 : un suffixe « -1000 » tronque au plus la base à 75 caractères.
  const existants = await tx[modele].findMany({
    where: { boutique_id: boutiqueId, slug: { startsWith: racine.slice(0, LONGUEUR_MAX - 5) } },
    select: { slug: true },
  });
  const pris = new Set(existants.map((e) => e.slug));
  for (let n = 1; n <= TENTATIVES_MAX; n++) {
    const suffixe = n === 1 ? '' : `-${n}`;
    const candidat = `${sansTiretsExtremes(racine.slice(0, LONGUEUR_MAX - suffixe.length))}${suffixe}`;
    if (!pris.has(candidat)) return candidat;
  }
  throw new Error(`Aucun slug libre trouvé pour « ${racine} »`);
}

module.exports = { slugLocalLibre };
