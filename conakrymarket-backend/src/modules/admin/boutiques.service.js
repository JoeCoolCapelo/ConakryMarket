// Consultation et blocage des boutiques par l'admin (accès plateforme via prismaAdmin).
// L'admin n'écrit que bloquee_par_admin, motif_blocage et bloquee_le sur boutiques.
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');
const { calculerStatut } = require('../boutiques/statut');
const { lireReglage } = require('../reglages/reglages.service');
const evenements = require('../notifications/evenements');
const { expressionStatut } = require('./statutSql');
const { formerDemandes, INCLUDE_LISTE } = require('./abonnements.service');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

const introuvable = () => new AppError('Boutique introuvable.', 404, 'BOUTIQUE_INTROUVABLE');

const lireSeuil = async () => Number((await lireReglage('seuil_alerte_jours')) ?? 7);

const PROPRIETAIRE = { select: { id: true, nom: true, email: true, telephone: true } };

const formeListe = (b, statut) => ({
  id: b.id, nom: b.nom, slug: b.slug, ville: b.ville, statut, bloquee_par_admin: b.bloquee_par_admin,
  formule: b.formule, date_fin_essai: b.date_fin_essai, date_fin_abonnement: b.date_fin_abonnement,
  proprietaire: b.proprietaire, nb_produits: b._count.produits, nb_commandes: b._count.commandes, cree_le: b.cree_le,
});

function conditions({ statut, q }, maintenant, seuil) {
  const c = [];
  if (statut === 'bloquee') c.push(Prisma.sql`b.bloquee_par_admin = true`);
  else if (statut) c.push(Prisma.sql`b.bloquee_par_admin = false AND ${expressionStatut(maintenant, seuil)} = ${statut}`);
  // strpos : recherche littérale (pas de jokers LIKE) sans tenir compte de la casse.
  if (q) c.push(Prisma.sql`(strpos(lower(b.nom), lower(${q})) > 0 OR strpos(lower(b.slug), lower(${q})) > 0 OR strpos(lower(u.email), lower(${q})) > 0)`);
  return c.length ? Prisma.sql`WHERE ${Prisma.join(c, ' AND ')}` : Prisma.empty;
}

async function lister({ statut, q, page, par_page }) {
  const seuil = await lireSeuil();
  const maintenant = new Date();
  const where = conditions({ statut, q }, maintenant, seuil);
  const [lignes, [{ total }]] = await Promise.all([
    prismaAdmin.$queryRaw`
      SELECT b.id, ${expressionStatut(maintenant, seuil)} AS statut
      FROM boutiques b JOIN utilisateurs u ON u.id = b.proprietaire_id
      ${where}
      ORDER BY b.cree_le DESC, b.id ASC
      LIMIT ${par_page} OFFSET ${(page - 1) * par_page}`,
    prismaAdmin.$queryRaw`SELECT count(*) AS total FROM boutiques b JOIN utilisateurs u ON u.id = b.proprietaire_id ${where}`,
  ]);

  const details = await prismaAdmin.boutique.findMany({
    where: { id: { in: lignes.map((l) => l.id) } },
    include: { formule: { select: { id: true, nom: true } }, proprietaire: PROPRIETAIRE, _count: { select: { produits: true, commandes: true } } },
  });
  const parId = new Map(details.map((d) => [d.id, d]));
  return { boutiques: lignes.map((l) => formeListe(parId.get(l.id), l.statut)), total: Number(total), page, par_page };
}

async function lire(id) {
  const seuil = await lireSeuil();
  const b = await prismaAdmin.boutique.findUnique({
    where: { id },
    include: {
      formule: { select: { id: true, nom: true } }, proprietaire: PROPRIETAIRE,
      _count: { select: { produits: true, commandes: true, categories: true, clients: true } },
    },
  });
  if (!b) throw introuvable();
  const [ca, demandes] = await Promise.all([
    prismaAdmin.commande.aggregate({ where: { boutique_id: id, statut: { not: 'annulee' } }, _sum: { montant_total: true } }),
    prismaAdmin.abonnement.findMany({ where: { boutique_id: id }, include: INCLUDE_LISTE, orderBy: [{ cree_le: 'desc' }, { id: 'asc' }], take: 10 }),
  ]);
  const statut = calculerStatut(b, new Date(), seuil);
  return {
    boutique: {
      ...formeListe(b, statut),
      logo_url: b.logo_url, banniere_url: b.banniere_url, couleur_principale: b.couleur_principale, description: b.description,
      telephone: b.telephone, whatsapp: b.whatsapp, adresse: b.adresse,
      motif_blocage: b.motif_blocage, bloquee_le: b.bloquee_le, reactivee_le: b.reactivee_le,
      stats: {
        nb_produits: b._count.produits, nb_categories: b._count.categories, nb_commandes: b._count.commandes,
        nb_clients: b._count.clients, chiffre_affaires: ca._sum.montant_total ?? 0n,
      },
      abonnements: await formerDemandes(demandes),
    },
  };
}

const reponseBlocage = (b, seuil) => ({
  boutique: {
    id: b.id, bloquee_par_admin: b.bloquee_par_admin, motif_blocage: b.motif_blocage, bloquee_le: b.bloquee_le,
    statut: calculerStatut(b, new Date(), seuil),
  },
});

// UPDATE atomique : idempotent, bloquee_le conservé si la boutique est déjà bloquée.
async function bloquer(id, { motif }) {
  const seuil = await lireSeuil();
  // Mise à jour et enfilement dans la même transaction ; un second blocage garde bloquee_le, donc la même clé.
  const lignes = await prismaAdmin.$transaction(async (tx) => {
    const l = await tx.$queryRaw`
      UPDATE boutiques SET bloquee_par_admin = true, motif_blocage = ${motif},
        bloquee_le = CASE WHEN bloquee_par_admin THEN COALESCE(bloquee_le, now()) ELSE now() END, modifie_le = now()
      WHERE id = ${id}::uuid
      RETURNING id, nom, proprietaire_id::text AS proprietaire_id, bloquee_par_admin, motif_blocage, bloquee_le, date_fin_essai, date_fin_abonnement`;
    if (l.length > 0) await evenements.boutiqueBloquee(tx, { boutique: l[0], motif, bloquee_le: l[0].bloquee_le });
    return l;
  }, TX_OPTIONS);
  if (lignes.length === 0) throw introuvable();
  return reponseBlocage(lignes[0], seuil);
}

async function debloquer(id) {
  const seuil = await lireSeuil();
  const lignes = await prismaAdmin.$transaction(async (tx) => {
    // Verrou de ligne : deux déblocages concurrents sont sérialisés, seul le premier voit la boutique bloquée.
    const avant = await tx.$queryRaw`SELECT bloquee_par_admin, bloquee_le FROM boutiques WHERE id = ${id}::uuid FOR UPDATE`;
    if (avant.length === 0) return [];
    const l = await tx.$queryRaw`
      UPDATE boutiques SET bloquee_par_admin = false, motif_blocage = NULL, bloquee_le = NULL, modifie_le = now()
      WHERE id = ${id}::uuid
      RETURNING id, nom, proprietaire_id::text AS proprietaire_id, bloquee_par_admin, motif_blocage, bloquee_le, date_fin_essai, date_fin_abonnement`;
    // Un email par épisode de blocage : rien si la boutique n'était pas bloquée.
    if (avant[0].bloquee_par_admin) {
      await evenements.boutiqueDebloquee(tx, { boutique: l[0], bloquee_le: avant[0].bloquee_le });
    }
    return l;
  }, TX_OPTIONS);
  if (lignes.length === 0) throw introuvable();
  return reponseBlocage(lignes[0], seuil);
}

module.exports = { lister, lire, bloquer, debloquer };
