// Réglages modifiables de la plateforme (accès plateforme via prismaAdmin).
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');
const { REGLAGES } = require('../reglages/defaults');
const { viderCacheReglages } = require('../reglages/reglages.service');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };
const CLES = [
  'duree_essai_jours', 'seuil_alerte_jours', 'numero_orange_money_plateforme', 'boutiques_vitrines',
  'contact_adresse', 'contact_telephone', 'contact_email', 'texte_conditions', 'texte_confidentialite',
];

async function lireTous(client) {
  const lignes = await client.reglagePlateforme.findMany({ where: { cle: { in: CLES } } });
  const stockes = new Map(lignes.map((l) => [l.cle, l.valeur]));
  return { reglages: Object.fromEntries(CLES.map((cle) => [cle, stockes.has(cle) ? stockes.get(cle) : REGLAGES[cle]])) };
}

const lire = () => lireTous(prismaAdmin);

async function modifier(donnees) {
  try {
    return await prismaAdmin.$transaction(async (tx) => {
      if (donnees.boutiques_vitrines?.length) {
        const trouvees = await tx.boutique.findMany({ where: { id: { in: donnees.boutiques_vitrines } }, select: { id: true } });
        const ids = new Set(trouvees.map((b) => b.id));
        const inconnues = donnees.boutiques_vitrines.filter((id) => !ids.has(id));
        if (inconnues.length) throw new AppError('Certaines boutiques sont inconnues.', 400, 'BOUTIQUE_INCONNUE', inconnues);
      }
      for (const [cle, valeur] of Object.entries(donnees)) {
        await tx.reglagePlateforme.upsert({ where: { cle }, create: { cle, valeur }, update: { valeur } });
      }
      return await lireTous(tx);
    }, TX_OPTIONS);
  } finally {
    viderCacheReglages();
  }
}

module.exports = { lire, modifier };
