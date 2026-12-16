// Gestion admin des formules d'abonnement (accès plateforme via prismaAdmin). Une formule n'est jamais supprimée.
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

const existante = () => new AppError('Une formule porte déjà ce nom.', 409, 'FORMULE_EXISTANTE');
const introuvable = () => new AppError('Formule introuvable.', 404, 'FORMULE_INTROUVABLE');
const derniereActive = () =>
  new AppError('Impossible de désactiver la dernière formule active : l’inscription en a besoin.', 409, 'DERNIERE_FORMULE_ACTIVE');

const forme = (f, nbBoutiques) => ({
  id: f.id, nom: f.nom, prix_mensuel: f.prix_mensuel, prix_annuel: f.prix_annuel, max_produits: f.max_produits,
  retirer_mention: f.retirer_mention, domaine_perso: f.domaine_perso, actif: f.actif, ordre: f.ordre,
  nb_boutiques: nbBoutiques,
  // Champs bruts, y compris promo programmée ou expirée : l'admin doit pouvoir la modifier.
  promo: f.promo_pourcentage == null ? null : {
    pourcentage: f.promo_pourcentage, libelle: f.promo_libelle, debut: f.promo_debut, fin: f.promo_fin,
  },
});

const nbBoutiques = (tx, formule_id) => tx.boutique.count({ where: { formule_id } });

async function verifierNomLibre(tx, nom, sauf) {
  const pris = await tx.$queryRaw`SELECT id FROM formules WHERE lower(nom) = lower(${nom}) AND id IS DISTINCT FROM ${sauf ?? null}::uuid LIMIT 1`;
  if (pris.length > 0) throw existante();
}

// Traduit la violation d'unicité (course sur le nom) en 409 métier.
function traduire(err) {
  if (err?.code === 'P2002') throw existante();
  throw err;
}

async function lister() {
  const [formules, comptes] = await Promise.all([
    prismaAdmin.formule.findMany({ orderBy: [{ ordre: 'asc' }, { nom: 'asc' }] }),
    prismaAdmin.boutique.groupBy({ by: ['formule_id'], _count: { _all: true } }),
  ]);
  const parFormule = new Map(comptes.map((c) => [c.formule_id, c._count._all]));
  return { formules: formules.map((f) => forme(f, parFormule.get(f.id) ?? 0)) };
}

async function creer(donnees) {
  try {
    return await prismaAdmin.$transaction(async (tx) => {
      await verifierNomLibre(tx, donnees.nom);
      const formule = await tx.formule.create({
        data: { ...donnees, prix_mensuel: BigInt(donnees.prix_mensuel), prix_annuel: BigInt(donnees.prix_annuel) },
      });
      return { formule: forme(formule, 0) };
    }, TX_OPTIONS);
  } catch (err) {
    return traduire(err);
  }
}

async function modifier(id, donnees) {
  const { promo, ...reste } = donnees;
  const data = { ...reste };
  if (promo !== undefined) {
    data.promo_pourcentage = promo ? promo.pourcentage : null;
    data.promo_libelle = promo ? (promo.libelle || null) : null;
    data.promo_debut = promo ? promo.debut : null;
    data.promo_fin = promo ? promo.fin : null;
  }
  if (data.prix_mensuel !== undefined) data.prix_mensuel = BigInt(data.prix_mensuel);
  if (data.prix_annuel !== undefined) data.prix_annuel = BigInt(data.prix_annuel);
  try {
    return await prismaAdmin.$transaction(async (tx) => {
      if (data.actif === false) {
        // Verrou sur les formules actives : deux désactivations simultanées se sérialisent.
        const actives = await tx.$queryRaw`SELECT id FROM formules WHERE actif ORDER BY id FOR UPDATE`;
        if (actives.some((f) => f.id === id) && actives.length === 1) throw derniereActive();
      }
      const courante = await tx.formule.findUnique({ where: { id } });
      if (!courante) throw introuvable();
      if (data.nom !== undefined) await verifierNomLibre(tx, data.nom, id);
      const formule = await tx.formule.update({ where: { id }, data });
      return { formule: forme(formule, await nbBoutiques(tx, id)) };
    }, TX_OPTIONS);
  } catch (err) {
    return traduire(err);
  }
}

module.exports = { lister, creer, modifier };
