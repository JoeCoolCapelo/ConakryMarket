// Annule les commandes restées 'nouvelle' au-delà du délai d'expiration (72 h par défaut).
const config = require('../core/config');
const { prismaAdmin } = require('../core/db/admin');
const commandes = require('../modules/commandes/commande.service');
const { calculerStatut } = require('../modules/boutiques/statut');
const { lireReglage } = require('../modules/reglages/reglages.service');

const HEURE_MS = 60 * 60 * 1000;
const LOT_MAX = 500;
const CODES_IGNORES = new Set(['STATUT_CONFLIT', 'COMMANDE_INTROUVABLE']);

// Les boutiques bloquées ou suspendues ne sont pas touchées : le marchand n'a pas pu agir.
async function expirerCommandes(maintenant = new Date()) {
  const limite = new Date(maintenant.getTime() - config.commandes.expirationHeures * HEURE_MS);
  const candidates = await prismaAdmin.commande.findMany({
    where: { statut: 'nouvelle', cree_le: { lt: limite } },
    select: {
      id: true, boutique_id: true,
      boutique: { select: { bloquee_par_admin: true, date_fin_essai: true, date_fin_abonnement: true } },
    },
    orderBy: { cree_le: 'asc' },
    take: LOT_MAX,
  });
  if (candidates.length === 0) return { expirees: 0, ignorees: 0 };

  const seuil = (await lireReglage('seuil_alerte_jours')) ?? 7;
  let expirees = 0;
  let ignorees = 0;
  for (const c of candidates) {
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
  return { expirees, ignorees };
}

module.exports = { expirerCommandes };
