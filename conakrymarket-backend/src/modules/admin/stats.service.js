// Statistiques de la plateforme pour l'admin : agrégats SQL (accès plateforme via prismaAdmin).
// Mois en UTC ; statut calculé par expressionStatut (jamais la colonne stockée).
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { JOUR_MS } = require('../boutiques/statut');
const { lireReglage } = require('../reglages/reglages.service');
const { expressionStatut } = require('./statutSql');

const STATUTS = ['essai', 'active', 'alerte', 'suspendue', 'bloquee'];

// 12 derniers mois UTC (mois courant inclus), mois vides à 0.
function serieMensuelle(maintenant, source, valeur) {
  return prismaAdmin.$queryRaw`
    WITH mois AS (
      SELECT generate_series(
        date_trunc('month', ${maintenant}::timestamptz AT TIME ZONE 'UTC') - interval '11 months',
        date_trunc('month', ${maintenant}::timestamptz AT TIME ZONE 'UTC'),
        interval '1 month') AS m
    )
    SELECT to_char(mois.m, 'YYYY-MM') AS mois, ${valeur} AS valeur
    FROM mois
    LEFT JOIN LATERAL (${source}) s ON date_trunc('month', s.date AT TIME ZONE 'UTC') = mois.m
    GROUP BY mois.m
    ORDER BY mois.m`;
}

async function lire(maintenant = new Date()) {
  const seuil = Number((await lireReglage('seuil_alerte_jours')) ?? 7);
  const statut = expressionStatut(maintenant, seuil);
  const echeance = Prisma.sql`(CASE
    WHEN b.date_fin_abonnement > ${maintenant}::timestamptz THEN b.date_fin_abonnement
    WHEN b.date_fin_essai > ${maintenant}::timestamptz THEN b.date_fin_essai END)`;

  const [parStatut, [{ n: demandes }], revenus, inscriptions, expirees, [totaux]] = await Promise.all([
    prismaAdmin.$queryRaw`
      SELECT (CASE WHEN b.bloquee_par_admin THEN 'bloquee' ELSE ${statut} END) AS statut, count(*) AS n
      FROM boutiques b GROUP BY 1`,
    prismaAdmin.$queryRaw`SELECT count(*) AS n FROM abonnements WHERE statut = 'en_attente'`,
    serieMensuelle(
      maintenant,
      Prisma.sql`SELECT a.traite_le AS date, a.montant FROM abonnements a WHERE a.statut = 'valide' AND a.traite_le IS NOT NULL`,
      Prisma.sql`COALESCE(sum(s.montant), 0)::bigint`
    ),
    serieMensuelle(
      maintenant,
      Prisma.sql`SELECT b.cree_le AS date, b.id FROM boutiques b`,
      Prisma.sql`count(s.id)`
    ),
    prismaAdmin.$queryRaw`
      SELECT b.id, b.nom, b.slug, ${statut} AS statut, ${echeance} AS echeance
      FROM boutiques b
      WHERE b.bloquee_par_admin = false
        AND ${echeance} IS NOT NULL
        AND ${echeance} <= ${maintenant}::timestamptz + (${seuil}::double precision * 86400) * interval '1 second'
      ORDER BY ${echeance} ASC, b.id ASC
      LIMIT 20`,
    prismaAdmin.$queryRaw`
      SELECT (SELECT count(*) FROM produits) AS produits,
             (SELECT count(*) FROM commandes) AS commandes,
             (SELECT COALESCE(sum(montant_total), 0)::bigint FROM commandes WHERE statut <> 'annulee') AS ca`,
  ]);

  const par_statut = Object.fromEntries(STATUTS.map((s) => [s, 0]));
  for (const l of parStatut) par_statut[l.statut] = Number(l.n);

  return {
    boutiques: { total: STATUTS.reduce((t, s) => t + par_statut[s], 0), par_statut },
    demandes_en_attente: Number(demandes),
    revenus_par_mois: revenus.map((r) => ({ mois: r.mois, montant: r.valeur })),
    inscriptions_par_mois: inscriptions.map((r) => ({ mois: r.mois, nombre: Number(r.valeur) })),
    bientot_expirees: expirees.map((e) => ({
      id: e.id, nom: e.nom, slug: e.slug, statut: e.statut, echeance: e.echeance,
      jours_restants: Math.ceil((e.echeance - maintenant) / JOUR_MS),
    })),
    totaux: { produits: Number(totaux.produits), commandes: Number(totaux.commandes), chiffre_affaires_boutiques: totaux.ca },
  };
}

module.exports = { lire };
