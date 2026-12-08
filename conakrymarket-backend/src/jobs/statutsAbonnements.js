// Recalcul périodique du statut d'abonnement de toutes les boutiques (y compris bloquées :
// bloquee_par_admin est indépendant du statut).
const { prismaAdmin } = require('../core/db/admin');
const { calculerStatut } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

const TAILLE_PAGE = 500;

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
      const { count } = await prismaAdmin.boutique.updateMany({
        where: { id: b.id, statut: b.statut },
        data: { statut: vers },
      });
      // plan 6 : notifier abonnement.alerte / abonnement.suspendu selon vers
      if (count > 0) transitions.push({ boutique_id: b.id, de: b.statut, vers });
    }
    if (page.length < taillePage) break;
    curseur = page[page.length - 1].id;
  }
  return { transitions };
}

module.exports = { recalculerStatuts, TAILLE_PAGE };
