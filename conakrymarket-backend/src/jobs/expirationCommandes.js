// Annule les commandes restées 'nouvelle' au-delà du délai d'expiration (72 h par défaut).
const config = require('../core/config');
const { prismaAdmin } = require('../core/db/admin');
const commandes = require('../modules/commandes/commande.service');
const { calculerStatut } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

const HEURE_MS = 60 * 60 * 1000;
const TAILLE_PAGE = 500;
const CODES_IGNORES = new Set(['STATUT_CONFLIT', 'COMMANDE_INTROUVABLE']);

// Les boutiques bloquées ou suspendues ne sont pas touchées : le marchand n'a pas pu agir.
// Lecture par pages (curseur cree_le, id) : les commandes ignorées ne bloquent pas les suivantes.
async function expirerCommandes(maintenant = new Date(), { taillePage = TAILLE_PAGE } = {}) {
  const limite = new Date(maintenant.getTime() - config.commandes.expirationHeures * HEURE_MS);
  let seuil;
  let expirees = 0;
  let ignorees = 0;
  let curseur = null;
  for (;;) {
    const page = await prismaAdmin.commande.findMany({
      where: {
        statut: 'nouvelle',
        boutique: { bloquee_par_admin: false },
        AND: [
          { cree_le: { lt: limite } },
          ...(curseur
            ? [{ OR: [{ cree_le: { gt: curseur.cree_le } }, { cree_le: curseur.cree_le, id: { gt: curseur.id } }] }]
            : []),
        ],
      },
      select: {
        id: true, boutique_id: true, cree_le: true,
        boutique: { select: { bloquee_par_admin: true, date_fin_essai: true, date_fin_abonnement: true } },
      },
      orderBy: [{ cree_le: 'asc' }, { id: 'asc' }],
      take: taillePage,
    });
    if (page.length === 0) break;
    if (seuil === undefined) seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
    for (const c of page) {
      if (c.boutique.bloquee_par_admin || calculerStatut(c.boutique, maintenant, seuil) === 'suspendue') {
        ignorees += 1;
        continue;
      }
      try {
        await commandes.changerStatut(c.boutique_id, c.id, 'annulee', { par: 'systeme', attendu: 'nouvelle' });
        expirees += 1;
      } catch (err) {
        if (CODES_IGNORES.has(err.code)) ignorees += 1;
        else console.error(`Expiration de la commande ${c.id} impossible :`, err);
      }
    }
    if (page.length < taillePage) break;
    curseur = { cree_le: page[page.length - 1].cree_le, id: page[page.length - 1].id };
  }
  return { expirees, ignorees };
}

module.exports = { expirerCommandes, TAILLE_PAGE };
