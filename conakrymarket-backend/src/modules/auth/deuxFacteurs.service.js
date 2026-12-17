// Double authentification (TOTP), obligatoire pour les admins : connexion en deux étapes, activation, codes de
// secours, désactivation. Accès plateforme via prismaAdmin (zone autorisée : src/modules/auth/**).
const QRCode = require('qrcode');
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');
const { signerJeton2fa, verifierJeton2fa } = require('../../core/jwt');
const { verifierMotDePasse } = require('../../core/password');
const totp = require('../../core/totp');
const evenements = require('../notifications/evenements');
const securite = require('./securite.service');

// auth.service importe ce module : on le charge à l'appel pour éviter une dépendance circulaire.
const auth = () => require('./auth.service');

const MAX_ECHECS = 5;

const jetonInvalide = () => new AppError(
  'Votre étape de vérification a expiré ou a été bloquée. Reconnectez-vous avec votre mot de passe.', 401, 'JETON_2FA_INVALIDE',
);
const codeInvalide = (message = 'Code incorrect. Vérifiez l’heure de votre téléphone et réessayez.') =>
  new AppError(message, 400, 'CODE_INVALIDE');

// Appelée par la connexion quand le mot de passe d'un admin est correct : pas de session, seulement l'étape suivante.
async function etapeConnexionAdmin(user) {
  const u = await prismaAdmin.utilisateur.update({
    where: { id: user.id }, data: { totp_echecs: 0 }, select: { totp_active_le: true },
  });
  return { deux_facteurs: u.totp_active_le ? 'requis' : 'a_configurer', jeton_2fa: signerJeton2fa({ sub: user.id }) };
}

// Admin désigné par un jeton temporaire valide et non bloqué.
async function adminDuJeton(jeton) {
  const p = verifierJeton2fa(jeton);
  if (!p) throw jetonInvalide();
  const u = await prismaAdmin.utilisateur.findUnique({ where: { id: p.sub } });
  if (!u || u.role !== 'admin' || u.totp_echecs >= MAX_ECHECS) throw jetonInvalide();
  return u;
}

async function compterEchec(u) {
  await prismaAdmin.utilisateur.update({ where: { id: u.id }, data: { totp_echecs: { increment: 1 } } });
  await securite.noterEchec({ utilisateur: u, type: 'code_2fa' });
}

async function preparer({ jeton_2fa }) {
  const u = await adminDuJeton(jeton_2fa);
  if (u.totp_active_le) throw new AppError('La double authentification est déjà activée.', 400, 'DEJA_ACTIVE');
  const cle = totp.genererSecret();
  await prismaAdmin.utilisateur.update({ where: { id: u.id }, data: { totp_secret_attente: totp.chiffrer(cle) } });
  const qr = await QRCode.toDataURL(totp.urlOtpauth({ secret: cle, email: u.email }), { margin: 1, width: 240 });
  return { qr, cle };
}

async function activer({ jeton_2fa, code }, contexte = {}) {
  const u = await adminDuJeton(jeton_2fa);
  if (u.totp_active_le || !u.totp_secret_attente) {
    throw new AppError('Recommencez l’activation : affichez à nouveau le QR code.', 400, 'ACTIVATION_NON_PREPAREE');
  }
  const pas = totp.verifierCode(totp.dechiffrer(u.totp_secret_attente), code);
  if (pas === null) {
    await compterEchec(u);
    throw codeInvalide();
  }
  const { codes, hashes } = totp.genererCodesSecours();
  const active = await prismaAdmin.$transaction(async (tx) => {
    const maj = await tx.utilisateur.update({
      where: { id: u.id },
      data: {
        totp_secret: u.totp_secret_attente, totp_secret_attente: null, totp_active_le: new Date(),
        totp_dernier_pas: pas, totp_echecs: 0, codes_secours: hashes,
      },
    });
    await evenements.deuxFacteursActive(tx, { utilisateur_id: u.id, nom: u.nom });
    return maj;
  });
  return { ...(await auth().ouvrirSession(active, contexte)), codes_secours: codes };
}

// Vérifie un code de l'appli (anti-rejeu) ou, si `secoursAccepte`, un code de secours (consommé).
// → true si accepté. L'écriture est gardée par l'état lu : deux requêtes simultanées n'acceptent pas le même code.
async function consommerCode(u, code, { secoursAccepte = true } = {}) {
  const pas = totp.verifierCode(totp.dechiffrer(u.totp_secret), code, { dernierPas: u.totp_dernier_pas });
  if (pas !== null) {
    const { count } = await prismaAdmin.utilisateur.updateMany({
      where: { id: u.id, totp_dernier_pas: u.totp_dernier_pas },
      data: { totp_dernier_pas: pas, totp_echecs: 0 },
    });
    return count === 1;
  }
  if (!secoursAccepte) return false;
  const hash = totp.hacherCodeSecours(code);
  if (!u.codes_secours.includes(hash)) return false;
  const { count } = await prismaAdmin.utilisateur.updateMany({
    where: { id: u.id, codes_secours: { has: hash } },
    data: { codes_secours: u.codes_secours.filter((h) => h !== hash), totp_echecs: 0 },
  });
  return count === 1;
}

async function verifier({ jeton_2fa, code }, contexte = {}) {
  const u = await adminDuJeton(jeton_2fa);
  if (!u.totp_active_le) throw jetonInvalide();
  if (!(await consommerCode(u, code))) {
    await compterEchec(u);
    throw codeInvalide('Code incorrect. Tapez le code à 6 chiffres de votre application, ou un code de secours.');
  }
  return auth().ouvrirSession(u, contexte);
}

const lireAdmin = (id) => prismaAdmin.utilisateur.findUniqueOrThrow({ where: { id } });

// Depuis le Profil admin (session) : nouveaux codes de secours, les anciens ne marchent plus.
async function regenererCodesSecours(user, { code }) {
  const u = await lireAdmin(user.id);
  if (!(await consommerCode(u, code, { secoursAccepte: false }))) throw codeInvalide();
  const { codes, hashes } = totp.genererCodesSecours();
  await prismaAdmin.utilisateur.update({ where: { id: u.id }, data: { codes_secours: hashes } });
  return { codes_secours: codes };
}

// Désactivation : mot de passe + code. La session courante tombe (protect exige le 2FA pour un admin) et
// l'activation est redemandée à la prochaine connexion.
async function desactiver(user, { mot_de_passe, code }) {
  const u = await lireAdmin(user.id);
  if (!(await verifierMotDePasse(mot_de_passe, u.mot_de_passe_hash))) {
    throw new AppError('Mot de passe incorrect.', 400, 'MOT_DE_PASSE_INCORRECT');
  }
  if (!(await consommerCode(u, code))) throw codeInvalide();
  await prismaAdmin.$transaction(async (tx) => {
    await tx.utilisateur.update({ where: { id: u.id }, data: CHAMPS_DESACTIVES });
    await evenements.deuxFacteursDesactive(tx, { utilisateur_id: u.id, nom: u.nom });
    await evenements.admin2faDesactive(tx);
  });
  return { message: 'Double authentification désactivée. Vous devrez la réactiver à votre prochaine connexion.' };
}

const CHAMPS_DESACTIVES = {
  totp_secret: null, totp_secret_attente: null, totp_active_le: null, totp_dernier_pas: null, totp_echecs: 0, codes_secours: [],
};

module.exports = {
  etapeConnexionAdmin, preparer, activer, verifier, regenererCodesSecours, desactiver, CHAMPS_DESACTIVES,
};
