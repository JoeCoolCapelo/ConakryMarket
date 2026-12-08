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
// Lecture par pages (curseur sur l'id seul : cree_le a une précision
// microseconde que les Date JS tronquent, ce qui ferait boucler un curseur sur cree_le) : les commandes ignorées ne bloquent pas les suivantes.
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
          // Après une réactivation, le marchand dispose du même délai pour traiter ses anciennes commandes.
          { boutique: { OR: [{ reactivee_le: null }, { reactivee_le: { lt: limite } }] } },
          { cree_le: { lt: limite } },
          ...(curseur ? [{ id: { gt: curseur } }] : []),
        ],
      },
      select: {
        id: true, boutique_id: true,
        boutique: { select: { bloquee_par_admin: true, date_fin_essai: true, date_fin_abonnement: true } },
      },
      orderBy: { id: 'asc' },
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
    curseur = page[page.length - 1].id;
  }
  return { expirees, ignorees };
}

module.exports = { expirerCommandes, TAILLE_PAGE };
