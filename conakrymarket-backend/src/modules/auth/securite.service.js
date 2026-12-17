// Alertes de sécurité : journal des connexions ratées et décisions d'alerte (titulaire du compte, admin).
// Accès plateforme via prismaAdmin (zone autorisée : src/modules/auth/**). Ne lève jamais : une alerte en
// panne ne doit pas bloquer une connexion.
const { createHash } = require('crypto');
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

// Pendant une attaque, chaque échec repasse ici : un simple comptage indexé, puis rien de plus tant que
// l'alerte de l'heure est déjà en file. Les comptes visés ne sont comptés (en SQL) qu'au moment d'alerter.
async function evaluerMasse(maintenant) {
  const depuis = new Date(maintenant - FENETRE_MASSE_MS);
  const echecs = await prismaAdmin.echecConnexion.count({ where: { cree_le: { gt: depuis } } });
  if (echecs < SEUIL_MASSE) return;
  const heure = heureDe(maintenant);
  const dejaAlerte = await prismaAdmin.notification.findUnique({
    where: { cle_unicite: `securite.attaque_masse:${heure}` }, select: { id: true },
  });
  if (dejaAlerte) return;
  const [{ comptes }] = await prismaAdmin.$queryRaw`
    SELECT COUNT(DISTINCT utilisateur_id)::int AS comptes FROM echecs_connexion WHERE cree_le > ${depuis}`;
  await evenements.attaqueMasse(prismaAdmin, { echecs, comptes, heure });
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

// --- Appareils -------------------------------------------------------------------------------------
// Le site envoie un identifiant aléatoire (en-tête X-Appareil) ; seule son empreinte est gardée.
const MAX_APPAREILS = 10;
const APPAREIL_VALIDE = /^[A-Za-z0-9-]{1,100}$/;
const empreinte = (appareil) => createHash('sha256').update(appareil).digest('hex');

// « Chrome sur Android » à partir du User-Agent (ordre des tests : Edge et Opera se disent aussi Chrome).
function decrireAppareil(userAgent) {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  const navigateur = [[/Edg\//, 'Edge'], [/OPR\/|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'],
    [/Firefox\/|FxiOS/, 'Firefox'], [/Chrome\/|CriOS/, 'Chrome'], [/Safari\//, 'Safari']].find(([re]) => re.test(ua))?.[1];
  const systeme = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'],
    [/Mac OS X|Macintosh/, 'Mac'], [/Linux/, 'Linux']].find(([re]) => re.test(ua))?.[1];
  if (!navigateur && !systeme) return 'Appareil inconnu';
  if (!navigateur) return `Appareil ${systeme}`;
  return systeme ? `${navigateur} sur ${systeme}` : navigateur;
}

const dateConakry = (d) => d.toLocaleString('fr-FR', { timeZone: 'Africa/Conakry', dateStyle: 'long', timeStyle: 'short' });

// À l'ouverture d'une session. Compte sans appareil connu : le premier appareil est enregistré sans alerte
// (pas d'alertes en série le jour de la mise en place). Sans identifiant valide : inconnu, jamais enregistré.
async function verifierAppareil({ utilisateur, appareil, userAgent, maintenant = new Date() }) {
  try {
    const u = await prismaAdmin.utilisateur.findUnique({ where: { id: utilisateur.id }, select: { appareils_connus: true } });
    if (!u) return;
    const valide = typeof appareil === 'string' && APPAREIL_VALIDE.test(appareil);
    const e = valide ? empreinte(appareil) : null;
    if (e && u.appareils_connus.includes(e)) return;
    if (e) {
      await prismaAdmin.utilisateur.update({
        where: { id: utilisateur.id }, data: { appareils_connus: [...u.appareils_connus, e].slice(-MAX_APPAREILS) },
      });
    }
    if (u.appareils_connus.length === 0) return;
    const details = { appareil: decrireAppareil(userAgent), le: dateConakry(maintenant) };
    await evenements.nouvelAppareil(prismaAdmin, { utilisateur_id: utilisateur.id, nom: utilisateur.nom, ...details });
    if (utilisateur.role === 'admin') await evenements.adminNouvelAppareil(prismaAdmin, details);
  } catch (err) {
    journaliser('nouvel appareil')(err);
  }
}

async function telephoneModifie({ utilisateur, ancien, nouveau }) {
  if ((ancien ?? '') === (nouveau ?? '')) return;
  await evenements.telephoneModifie(prismaAdmin, { utilisateur_id: utilisateur.id, nom: utilisateur.nom, ancien, nouveau })
    .catch(journaliser('téléphone modifié'));
}

module.exports = { noterEchec, verifierAppareil, telephoneModifie, decrireAppareil, SEUIL_COMPTE, SEUIL_MASSE };
