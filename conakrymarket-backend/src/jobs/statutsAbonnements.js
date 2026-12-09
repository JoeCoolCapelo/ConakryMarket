// Recalcul périodique du statut d'abonnement de toutes les boutiques (y compris bloquées :
// bloquee_par_admin est indépendant du statut).
const { prismaAdmin } = require('../core/db/admin');
const { calculerStatut } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');
const evenements = require('../modules/notifications/evenements');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

const TAILLE_PAGE = 500;

// Écrit la transition seulement si la boutique est telle qu'on l'a lue (statut et dates) :
// une validation d'admin survenue entre la lecture et l'écriture n'est jamais écrasée.
// L'email d'alerte ou de suspension est enfilé dans la même transaction, seulement si une ligne a été touchée :
// la garde et la tâche horaire concurrentes n'en produisent qu'un (la clé d'unicité fait le reste).
async function appliquerTransition(b, vers) {
  return prismaAdmin.$transaction(async (tx) => {
    const { count } = await tx.boutique.updateMany({
      where: {
        id: b.id,
        statut: b.statut,
        date_fin_essai: b.date_fin_essai,
        date_fin_abonnement: b.date_fin_abonnement,
      },
      data: { statut: vers },
    });
    if (count === 0) return false;
    // Sans aucune date de fin (données manuelles), pas d'échéance à notifier : la transition reste appliquée.
    if ((vers === 'alerte' || vers === 'suspendue') && (b.date_fin_abonnement || b.date_fin_essai)) {
      const boutique = await tx.boutique.findUniqueOrThrow({
        where: { id: b.id }, select: { id: true, nom: true, proprietaire_id: true },
      });
      // Échéance concernée : fin d'abonnement pour l'alerte ; dernière date de fin connue pour la suspension.
      const fins = [b.date_fin_abonnement, b.date_fin_essai].filter(Boolean);
      const echeance = vers === 'alerte' ? b.date_fin_abonnement : new Date(Math.max(...fins.map((d) => d.getTime())));
      await evenements.transitionAbonnement(tx, { boutique, vers, echeance });
    }
    return true;
  }, TX_OPTIONS);
}

async function recalculerStatuts(maintenant = new Date(), { taillePage = TAILLE_PAGE } = {}) {
  // Lu une seule fois, hors transaction (pool réduit).
  const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
  const transitions = [];
  let curseur = null;
  for (;;) {
    const page = await prismaAdmin.boutique.findMany({
      where: curseur ? { id: { gt: curseur } } : {},
      select: { id: true, statut: true, date_fin_essai: true, date_fin_abonnement: true },
      orderBy: { id: 'asc' },
      take: taillePage,
    });
    if (page.length === 0) break;
    for (const b of page) {
      const vers = calculerStatut(b, maintenant, seuil);
      if (vers === b.statut) continue;
      if (await appliquerTransition(b, vers)) transitions.push({ boutique_id: b.id, de: b.statut, vers });
    }
    if (page.length < taillePage) break;
    curseur = page[page.length - 1].id;
  }
  return { transitions };
}

module.exports = { recalculerStatuts, appliquerTransition, TAILLE_PAGE };
