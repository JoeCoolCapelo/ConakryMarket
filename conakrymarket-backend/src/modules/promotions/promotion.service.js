// Promos de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { estActive } = require('./prix');
const { erreursCoherence } = require('./promotion.validation');

const NB_TERMINEES = 10;
const INCLUDE = { categorie: { select: { id: true, nom: true } }, produits: { select: { produit_id: true } } };

const introuvable = () => new AppError('Promotion introuvable.', 404, 'PROMO_INTROUVABLE');
const nonModifiable = () => new AppError('Seule une promo programmée peut être modifiée ou supprimée.', 409, 'PROMO_NON_MODIFIABLE');
const validation = (champ, message) => new AppError('Données invalides', 400, 'VALIDATION', [{ champ: `body.${champ}`, message }]);

// 'terminee' : arrêtée, échue, ou plus rien à couvrir (catégorie supprimée, produits supprimés).
function etat(p, maintenant) {
  const videCategorie = p.portee === 'categorie' && !p.categorie_id;
  const videProduits = p.portee === 'produits' && p.produits.length === 0;
  if (!p.actif || p.fin <= maintenant || videCategorie || videProduits) return 'terminee';
  if (p.debut > maintenant) return 'programmee';
  return estActive(p, maintenant) ? 'en_cours' : 'terminee';
}

const forme = (p, maintenant) => ({
  id: p.id,
  titre: p.titre,
  pourcentage: p.pourcentage,
  portee: p.portee,
  categorie: p.categorie ? { id: p.categorie.id, nom: p.categorie.nom } : null,
  produit_ids: p.produits.map((x) => x.produit_id),
  debut: p.debut,
  fin: p.fin,
  actif: p.actif,
  etat: etat(p, maintenant),
});

const charger = (tx, boutiqueId, id) => tx.promotion.findFirst({ where: { id, boutique_id: boutiqueId }, include: INCLUDE });

// Catégorie et produits doivent appartenir à la boutique (la FK de catégorie ne le garantit pas).
async function verifierCibles(tx, boutiqueId, p) {
  if (p.portee === 'categorie') {
    const cat = await tx.categorie.findFirst({ where: { id: p.categorie_id, boutique_id: boutiqueId }, select: { id: true } });
    if (!cat) throw validation('categorie_id', 'Catégorie introuvable.');
  }
  if (p.portee === 'produits') {
    const nb = await tx.produit.count({ where: { boutique_id: boutiqueId, id: { in: p.produit_ids } } });
    if (nb !== p.produit_ids.length) throw validation('produit_ids', 'Un ou plusieurs produits sont introuvables.');
  }
}

// Une seule promo active à la fois par période. Verrou par boutique : deux créations simultanées ne passent pas toutes les deux.
async function verifierChevauchement(tx, boutiqueId, id, p) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`promo:${boutiqueId}`}))`;
  const autre = await tx.promotion.findFirst({
    where: {
      boutique_id: boutiqueId, actif: true, ...(id ? { id: { not: id } } : {}), debut: { lt: p.fin }, fin: { gt: p.debut },
      // Une promo vidée par une suppression (catégorie ou produits) est terminée : elle ne bloque plus personne.
      NOT: [{ portee: 'categorie', categorie_id: null }, { portee: 'produits', produits: { none: {} } }],
    },
    select: { id: true },
  });
  if (autre) throw new AppError('Une autre promo est déjà active sur cette période.', 409, 'PROMO_CHEVAUCHEMENT');
}

const remplacerProduits = async (tx, boutiqueId, promotionId, produitIds) => {
  await tx.promotionProduit.deleteMany({ where: { boutique_id: boutiqueId, promotion_id: promotionId } });
  if (produitIds.length) {
    await tx.promotionProduit.createMany({
      data: produitIds.map((produit_id) => ({ promotion_id: promotionId, produit_id, boutique_id: boutiqueId })),
    });
  }
};

const dedoublonner = (ids) => [...new Set(ids || [])];

function lister(boutique) {
  return withBoutique(boutique.id, async (tx) => {
    const maintenant = new Date();
    const promos = await tx.promotion.findMany({ where: { boutique_id: boutique.id }, orderBy: { debut: 'desc' }, include: INCLUDE });
    const formes = promos.map((p) => forme(p, maintenant));
    let terminees = 0;
    const promotions = formes.filter((p) => p.etat !== 'terminee' || ++terminees <= NB_TERMINEES);
    return { promotions };
  });
}

function creer(boutique, donnees) {
  return withBoutique(boutique.id, async (tx) => {
    const maintenant = new Date();
    const p = {
      titre: donnees.titre,
      pourcentage: donnees.pourcentage,
      portee: donnees.portee,
      categorie_id: donnees.portee === 'categorie' ? donnees.categorie_id : null,
      produit_ids: donnees.portee === 'produits' ? dedoublonner(donnees.produit_ids) : [],
      debut: donnees.debut || maintenant,
      fin: donnees.fin,
    };
    await verifierCibles(tx, boutique.id, p);
    await verifierChevauchement(tx, boutique.id, null, p);
    const creee = await tx.promotion.create({
      data: {
        boutique_id: boutique.id, titre: p.titre, pourcentage: p.pourcentage, portee: p.portee,
        categorie_id: p.categorie_id, debut: p.debut, fin: p.fin,
      },
    });
    await remplacerProduits(tx, boutique.id, creee.id, p.produit_ids);
    return { promotion: forme(await charger(tx, boutique.id, creee.id), maintenant) };
  });
}

function modifier(boutique, id, donnees) {
  return withBoutique(boutique.id, async (tx) => {
    const maintenant = new Date();
    const existante = await charger(tx, boutique.id, id);
    if (!existante) throw introuvable();
    if (etat(existante, maintenant) !== 'programmee') throw nonModifiable();

    const portee = donnees.portee ?? existante.portee;
    const p = {
      titre: donnees.titre ?? existante.titre,
      pourcentage: donnees.pourcentage ?? existante.pourcentage,
      portee,
      categorie_id: portee === 'categorie' ? (donnees.categorie_id !== undefined ? donnees.categorie_id : existante.categorie_id) : (donnees.categorie_id ?? null),
      produit_ids: portee === 'produits' ? dedoublonner(donnees.produit_ids ?? existante.produits.map((x) => x.produit_id)) : [],
      debut: donnees.debut ?? existante.debut,
      fin: donnees.fin ?? existante.fin,
    };
    const erreurs = erreursCoherence(p, maintenant);
    if (erreurs.length) throw new AppError('Données invalides', 400, 'VALIDATION', erreurs);
    if (p.produit_ids.length > 50) throw validation('produit_ids', 'Une promo couvre au plus 50 produits.');
    await verifierCibles(tx, boutique.id, p);
    await verifierChevauchement(tx, boutique.id, id, p);
    await tx.promotion.updateMany({
      where: { id, boutique_id: boutique.id },
      data: { titre: p.titre, pourcentage: p.pourcentage, portee: p.portee, categorie_id: p.categorie_id, debut: p.debut, fin: p.fin },
    });
    await remplacerProduits(tx, boutique.id, id, p.produit_ids);
    return { promotion: forme(await charger(tx, boutique.id, id), maintenant) };
  });
}

function arreter(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    const maintenant = new Date();
    const existante = await charger(tx, boutique.id, id);
    if (!existante) throw introuvable();
    if (etat(existante, maintenant) === 'terminee') {
      throw new AppError('Cette promo est déjà terminée.', 409, 'PROMO_TERMINEE');
    }
    await tx.promotion.updateMany({ where: { id, boutique_id: boutique.id }, data: { actif: false } });
    return { promotion: forme(await charger(tx, boutique.id, id), maintenant) };
  });
}

function supprimer(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    const existante = await charger(tx, boutique.id, id);
    if (!existante) throw introuvable();
    if (etat(existante, new Date()) !== 'programmee') throw nonModifiable();
    await tx.promotion.deleteMany({ where: { id, boutique_id: boutique.id } });
  });
}

module.exports = { lister, creer, modifier, arreter, supprimer };
