// Worker d'envoi des notifications. Réservation par bail (verrouille_jusqu_a) en une seule requête courte,
// puis envoi hors de toute transaction : aucune connexion n'est gardée pendant l'appel à l'adaptateur.
// Plusieurs instances peuvent tourner en même temps : FOR UPDATE SKIP LOCKED + bail → chaque ligne n'est
// prise que par une seule d'entre elles.
const { prismaAdmin } = require('../../core/db/admin');
const { adaptateurCourant, adaptateurWhatsappCourant } = require('./adaptateurs');

const MIN_MS = 60_000;
const BAIL_MS = 5 * MIN_MS;
// Délai avant la tentative suivante, selon le nombre de tentatives déjà faites (1, 2, 3) ; 4 au plus.
const DELAIS_MS = [MIN_MS, 5 * MIN_MS, 30 * MIN_MS];
const MAX_TENTATIVES = DELAIS_MS.length + 1;
// On arrête d'entamer de nouveaux envois du lot quand le bail va expirer (un autre worker pourrait les reprendre).
const MARGE_BAIL_MS = MIN_MS;
const CONTENU_SUPPRIME = '[contenu supprimé]';
// Adresses fictives des boutiques de démonstration : on n'écrit jamais à ce domaine (rebonds Brevo).
const SUFFIXE_DEMO = '@demo.conakrymarket.test';
const RETENTION_ENVOYEES_MS = 90 * 24 * 60 * MIN_MS;

async function reserver(taille, maintenant, bail) {
  return prismaAdmin.$queryRaw`
    WITH reservees AS (
      SELECT id FROM notifications
      WHERE statut = 'en_attente'
        AND prochain_essai_le <= ${maintenant}::timestamptz
        AND (verrouille_jusqu_a IS NULL OR verrouille_jusqu_a < ${maintenant}::timestamptz)
      ORDER BY prochain_essai_le
      LIMIT ${taille}
      FOR UPDATE SKIP LOCKED)
    UPDATE notifications n SET verrouille_jusqu_a = ${bail}::timestamptz, modifie_le = now()
    FROM reservees r WHERE n.id = r.id
    RETURNING n.id, n.type, n.destinataire_email, n.destinataire_utilisateur_id, n.destinataire_role,
              n.sujet, n.contenu, n.contenu_html, n.sensible, n.canal, n.tentatives, n.prochain_essai_le`;
}

// Adresses lues à l'envoi : un utilisateur qui a changé d'email reçoit à sa nouvelle adresse.
async function resoudreDestinataires(lignes) {
  const ids = [...new Set(lignes.map((l) => l.destinataire_utilisateur_id).filter(Boolean))];
  const utilisateurs = ids.length === 0 ? [] : await prismaAdmin.utilisateur.findMany({
    where: { id: { in: ids } }, select: { id: true, email: true },
  });
  const emailParId = new Map(utilisateurs.map((u) => [u.id, u.email]));
  const admins = !lignes.some((l) => l.destinataire_role === 'admin') ? [] : (await prismaAdmin.utilisateur.findMany({
    where: { role: 'admin' }, select: { email: true }, orderBy: { cree_le: 'asc' },
  })).map((u) => u.email);

  return (ligne) => {
    if (ligne.destinataire_email) return [ligne.destinataire_email];
    if (ligne.destinataire_utilisateur_id) return [emailParId.get(ligne.destinataire_utilisateur_id)].filter(Boolean);
    return admins.filter(Boolean);
  };
}

// Renvoie null si tous les envois ont réussi, sinon l'erreur qui décide du sort de la ligne :
// une erreur temporaire l'emporte (la ligne est retentée en entier), sinon l'erreur permanente.
// Rôle admin : une seule adresse refusée met la ligne en echec, même si les autres admins l'ont reçue.
async function envoyerLigne(ligne, adresses, adaptateur) {
  if (adresses.length === 0) return { permanente: true, message: 'Destinataire introuvable ou sans adresse' };
  const reelles = adresses.filter((a) => !a.toLowerCase().endsWith(SUFFIXE_DEMO));
  if (reelles.length < adresses.length) {
    // Ignorés (la ligne est traitée sans appel à l'adaptateur) ; l'adresse n'est pas journalisée.
    console.info(`[email] ${adresses.length - reelles.length} destinataire(s) de démonstration ignoré(s) (type ${ligne.type})`);
  }
  const erreurs = [];
  for (const a of reelles) {
    try {
      await adaptateur.envoyer({ a, sujet: ligne.sujet, texte: ligne.contenu, html: ligne.contenu_html, type: ligne.type });
    } catch (err) {
      // Toute erreur qui n'est pas déclarée permanente (bug, réseau…) est réessayée.
      erreurs.push({ permanente: err && err.permanente === true, message: String((err && err.message) || err) });
    }
  }
  if (erreurs.length === 0) return null;
  return erreurs.find((e) => !e.permanente) ?? erreurs[0];
}

// WhatsApp de l'admin : un seul destinataire (le numéro configuré), pas d'adresse email à résoudre.
async function envoyerWhatsapp(ligne, adaptateur) {
  try {
    await adaptateur.envoyer({ texte: ligne.contenu });
    return null;
  } catch (err) {
    return { permanente: err && err.permanente === true, message: String((err && err.message) || err) };
  }
}

function issue(ligne, erreur, maintenant) {
  const contenuPurge = ligne.sensible ? { contenu: CONTENU_SUPPRIME, contenu_html: CONTENU_SUPPRIME } : {};
  if (!erreur) return { bilan: 'envoyees', data: { statut: 'envoye', envoye_le: new Date(), ...contenuPurge } };
  const tentatives = ligne.tentatives + 1;
  const commun = { tentatives, erreur: erreur.message.slice(0, 500) };
  if (erreur.permanente || tentatives >= MAX_TENTATIVES) {
    return { bilan: 'echecs', data: { ...commun, statut: 'echec', ...contenuPurge } };
  }
  return {
    bilan: 'reessais',
    data: { ...commun, prochain_essai_le: new Date(maintenant.getTime() + DELAIS_MS[tentatives - 1]) },
  };
}

async function envoyerNotifications({ taille = 50, maintenant = new Date() } = {}) {
  const bail = new Date(maintenant.getTime() + BAIL_MS);
  const bilan = { envoyees: 0, reessais: 0, echecs: 0 };
  // UPDATE … RETURNING ne garantit pas l'ordre : les plus anciennes d'abord.
  const lignes = (await reserver(taille, maintenant, bail)).sort((x, y) => x.prochain_essai_le - y.prochain_essai_le);
  if (lignes.length === 0) return bilan;

  // Seules les lignes dont on détient encore le bail sont mises à jour.
  const notreBail = (ids) => ({ id: { in: ids }, statut: 'en_attente', verrouille_jusqu_a: bail });
  const adresses = await resoudreDestinataires(lignes);
  const adaptateur = adaptateurCourant();

  for (let i = 0; i < lignes.length; i += 1) {
    if (bail.getTime() - Date.now() < MARGE_BAIL_MS) {
      // Lot trop long : on rend les lignes non traitées, sans compter de tentative.
      await prismaAdmin.notification.updateMany({
        where: notreBail(lignes.slice(i).map((l) => l.id)), data: { verrouille_jusqu_a: null },
      });
      break;
    }
    const ligne = lignes[i];
    const erreur = ligne.canal === 'whatsapp'
      ? await envoyerWhatsapp(ligne, adaptateurWhatsappCourant())
      : await envoyerLigne(ligne, adresses(ligne), adaptateur);
    const { bilan: cle, data } = issue(ligne, erreur, maintenant);
    const { count } = await prismaAdmin.notification.updateMany({
      where: notreBail([ligne.id]), data: { ...data, verrouille_jusqu_a: null },
    });
    // count = 0 : bail perdu, la ligne appartient désormais à un autre worker ; elle n'est pas comptée ici.
    if (count > 0) bilan[cle] += 1;
  }
  return bilan;
}

// Les emails envoyés sont gardés 90 jours ; les échecs restent visibles par l'admin.
async function purgerNotifications(maintenant = new Date()) {
  const { count } = await prismaAdmin.notification.deleteMany({
    where: { statut: 'envoye', envoye_le: { lt: new Date(maintenant.getTime() - RETENTION_ENVOYEES_MS) } },
  });
  return { supprimees: count };
}

// Journal des connexions ratées : gardé 30 jours (il ne sert qu'aux alertes récentes).
const RETENTION_ECHECS_MS = 30 * 24 * 3_600_000;
async function purgerEchecsConnexion(maintenant = new Date()) {
  const { count } = await prismaAdmin.echecConnexion.deleteMany({
    where: { cree_le: { lt: new Date(maintenant.getTime() - RETENTION_ECHECS_MS) } },
  });
  return { supprimes: count };
}

module.exports = { envoyerNotifications, purgerNotifications, purgerEchecsConnexion, BAIL_MS, DELAIS_MS, MAX_TENTATIVES };
