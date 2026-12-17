// Alertes de sécurité : journal des connexions ratées et décisions d'alerte (titulaire du compte, admin).
// Accès plateforme via prismaAdmin (zone autorisée : src/modules/auth/**). Ne lève jamais : une alerte en
// panne ne doit pas bloquer une connexion.
const { prismaAdmin } = require('../../core/db/admin');
const evenements = require('../notifications/evenements');

const HEURE_MS = 3_600_000;
const SEUIL_COMPTE = 5; // échecs de mot de passe sur un compte, en 1 h
const SEUIL_MASSE = 20; // échecs sur toute la plateforme, en 10 min
const FENETRE_MASSE_MS = 10 * 60_000;

// Tranches de temps des clés de dédoublonnage, en heure de Conakry (UTC+0, sans heure d'été).
const jourDe = (d) => d.toISOString().slice(0, 10);
const heureDe = (d) => d.toISOString().slice(0, 13);

const journaliser = (contexte) => (err) => console.error(`[securite] ${contexte} :`, err.message);

async function evaluerCompte(utilisateur, maintenant) {
  const n = await prismaAdmin.echecConnexion.count({
    where: { utilisateur_id: utilisateur.id, type: 'mot_de_passe', cree_le: { gt: new Date(maintenant - HEURE_MS) } },
  });
  if (n >= SEUIL_COMPTE) {
    await evenements.echecsRepetes(prismaAdmin, { utilisateur_id: utilisateur.id, nom: utilisateur.nom, jour: jourDe(maintenant) });
  }
}

async function evaluerMasse(maintenant) {
  const depuis = new Date(maintenant - FENETRE_MASSE_MS);
  const [echecs, comptes] = await Promise.all([
    prismaAdmin.echecConnexion.count({ where: { cree_le: { gt: depuis } } }),
    prismaAdmin.echecConnexion.findMany({
      where: { cree_le: { gt: depuis }, utilisateur_id: { not: null } }, distinct: ['utilisateur_id'], select: { utilisateur_id: true },
    }),
  ]);
  if (echecs >= SEUIL_MASSE) {
    await evenements.attaqueMasse(prismaAdmin, { echecs, comptes: comptes.length, heure: heureDe(maintenant) });
  }
}

// Une connexion ratée : `utilisateur` = { id, nom, role } du compte visé, ou null si l'email est inconnu.
// `type` : 'mot_de_passe' | 'code_2fa'.
async function noterEchec({ utilisateur, type, maintenant = new Date() }) {
  try {
    await prismaAdmin.echecConnexion.create({ data: { utilisateur_id: utilisateur?.id ?? null, type, cree_le: maintenant } });
  } catch (err) {
    journaliser('journal des échecs')(err);
    return;
  }
  const verifs = [evaluerMasse(maintenant).catch(journaliser('attaque en masse'))];
  if (utilisateur && type === 'mot_de_passe') verifs.push(evaluerCompte(utilisateur, maintenant).catch(journaliser('échecs répétés')));
  if (utilisateur?.role === 'admin') {
    verifs.push(evenements.adminVise(prismaAdmin, { type, heure: heureDe(maintenant) }).catch(journaliser('admin visé')));
  }
  await Promise.all(verifs);
}

module.exports = { noterEchec, SEUIL_COMPTE, SEUIL_MASSE };
