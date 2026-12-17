// Service auth : inscription marchand + boutique, connexion, profil.
// Accès plateforme via prismaAdmin (zone autorisée : src/modules/auth/**).
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');
const { signerJeton } = require('../../core/jwt');
const { hacherMotDePasse, verifierMotDePasse } = require('../../core/password');
const { randomBytes, createHash } = require('crypto');
const evenements = require('../notifications/evenements');
const { slugifier, validerSlug, trouverSlugLibre } = require('../boutiques/slug');
const deuxFacteurs = require('./deuxFacteurs.service');
const securite = require('./securite.service');

const JOUR_MS = 24 * 60 * 60 * 1000;
const DUREE_ESSAI_PAR_DEFAUT = 14;
const TENTATIVES_SLUG_DERIVE = 3;
const HEURE_MS = 60 * 60 * 1000;
const DELAI_ENTRE_DEMANDES_MS = 2 * 60 * 1000;
// Plafond d'emails de réinitialisation par compte sur une heure glissante.
const MAX_REINITIALISATIONS_PAR_HEURE = 5;
const PLAFOND_ATTEINT = Symbol('plafond_reinitialisation');
// Durée minimale de la réponse à « mot de passe oublié » : compte existant ou non, la réponse arrive au même
// moment, donc le temps de réponse ne révèle pas si un email est inscrit. Nulle en test.
const DUREE_MIN_REPONSE_OUBLI_MS = process.env.NODE_ENV === 'test' ? 0 : 800;
const patienterJusqua = (instant) => new Promise((r) => setTimeout(r, Math.max(0, instant - Date.now())));
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Confirmation de l'adresse email : lien valable 48 h, au plus 5 renvois par 24 h.
const VALIDITE_CONFIRMATION_MS = 48 * HEURE_MS;
const MAX_CONFIRMATIONS_PAR_JOUR = 5;
const PLAFOND_CONFIRMATION = Symbol('plafond_confirmation');
const CHAMPS_USER = { id: true, nom: true, email: true, telephone: true, role: true, email_verifie_le: true, totp_active_le: true };

// Forme publique du compte : dates de confirmation et d'activation du 2FA réduites à des booléens.
function versCompte(user) {
  const { email_verifie_le, totp_active_le, ...reste } = user;
  return { ...reste, email_verifie: !!email_verifie_le, deux_facteurs: !!totp_active_le };
}
const CHAMPS_BOUTIQUE = { id: true, slug: true, nom: true, statut: true, date_fin_essai: true };

const MESSAGES = {
  SLUG_INVALIDE: 'Adresse de boutique invalide : 3 à 40 caractères, lettres minuscules, chiffres et tirets.',
  SLUG_RESERVE: 'Cette adresse de boutique est réservée.',
};

const erreurEmailUtilise = () => new AppError('Cet email est déjà utilisé.', 409, 'EMAIL_UTILISE');
const erreurSlugIndisponible = () => new AppError('Cette adresse de boutique est déjà prise.', 409, 'SLUG_INDISPONIBLE');
const erreurIdentifiants = () => new AppError('Email ou mot de passe incorrect.', 401, 'IDENTIFIANTS_INVALIDES');

// Champ en conflit d'une violation d'unicité Prisma (P2002), ou null.
function champEnConflit(err) {
  if (!err || err.code !== 'P2002') return null;
  const cible = err.meta && err.meta.target;
  const texte = Array.isArray(cible) ? cible.join(',') : String(cible || '');
  if (texte.includes('email')) return 'email';
  if (texte.includes('slug')) return 'slug';
  return null;
}

async function lireDureeEssaiJours(tx) {
  const reglage = await tx.reglagePlateforme.findUnique({ where: { cle: 'duree_essai_jours' } });
  const jours = Number(reglage && reglage.valeur);
  return Number.isFinite(jours) && jours > 0 ? jours : DUREE_ESSAI_PAR_DEFAUT;
}

const hacherJeton = (jeton) => createHash('sha256').update(jeton).digest('hex');
const nouveauJetonConfirmation = () => {
  const jeton = randomBytes(32).toString('base64url');
  return { jeton, data: { verif_email_hash: hacherJeton(jeton), verif_email_expire: new Date(Date.now() + VALIDITE_CONFIRMATION_MS) } };
};

function creerCompte({ nom, email, telephone, hash, boutique }) {
  return prismaAdmin.$transaction(async (tx) => {
    if (await tx.utilisateur.findUnique({ where: { email }, select: { id: true } })) throw erreurEmailUtilise();

    let slug = boutique.slug;
    if (slug !== undefined) {
      if (await tx.boutique.findUnique({ where: { slug }, select: { id: true } })) throw erreurSlugIndisponible();
    } else {
      slug = await trouverSlugLibre(slugifier(boutique.nom), tx);
    }

    const formule = await tx.formule.findFirst({ where: { actif: true }, orderBy: { ordre: 'asc' }, select: { id: true } });
    if (!formule) {
      console.error('Inscription impossible : aucune formule active (Admin > Formules).');
      throw new AppError('Les inscriptions sont momentanément fermées. Réessayez plus tard.', 503, 'INSCRIPTIONS_FERMEES');
    }
    const dureeEssai = await lireDureeEssaiJours(tx);

    const confirmation = nouveauJetonConfirmation();
    const user = await tx.utilisateur.create({
      data: { nom, email, telephone, mot_de_passe_hash: hash, role: 'marchand', ...confirmation.data },
      select: CHAMPS_USER,
    });
    const nouvelleBoutique = await tx.boutique.create({
      data: {
        slug,
        nom: boutique.nom,
        ville: boutique.ville,
        proprietaire_id: user.id,
        statut: 'essai',
        formule_id: formule.id,
        date_fin_essai: new Date(Date.now() + dureeEssai * JOUR_MS),
      },
      select: CHAMPS_BOUTIQUE,
    });
    await evenements.boutiqueCreee(tx, {
      utilisateur: user, boutique: nouvelleBoutique, duree_essai_jours: dureeEssai, jeton: confirmation.jeton,
    });
    return { user, boutique: nouvelleBoutique };
  }, { maxWait: 5000, timeout: 10000 });
}

async function inscrire({ nom, email, telephone, mot_de_passe, boutique }) {
  if (boutique.slug !== undefined) {
    const v = validerSlug(boutique.slug);
    if (!v.ok) throw new AppError(MESSAGES[v.code], 400, v.code);
  }
  const hash = await hacherMotDePasse(mot_de_passe);

  for (let tentative = 1; ; tentative++) {
    try {
      const { user, boutique: b } = await creerCompte({ nom, email, telephone, hash, boutique });
      return { token: signerJeton({ sub: user.id, role: user.role }), user: versCompte(user), boutique: b };
    } catch (err) {
      const champ = champEnConflit(err);
      if (champ === 'email') throw erreurEmailUtilise();
      if (champ === 'slug') {
        // Slug dérivé pris entre-temps par une inscription concurrente : on recalcule.
        if (boutique.slug === undefined && tentative < TENTATIVES_SLUG_DERIVE) continue;
        throw erreurSlugIndisponible();
      }
      throw err;
    }
  }
}

function boutiqueDe(utilisateurId) {
  return prismaAdmin.boutique.findFirst({
    where: { proprietaire_id: utilisateurId },
    orderBy: { cree_le: 'asc' },
    select: CHAMPS_BOUTIQUE,
  });
}

// Hash factice : un email inconnu coûte autant qu'un mauvais mot de passe.
let hashFactice;
const obtenirHashFactice = () => (hashFactice ??= hacherMotDePasse('mot-de-passe-factice'));

async function connecter({ email, mot_de_passe }, contexte = {}) {
  const trouve = await prismaAdmin.utilisateur.findUnique({
    where: { email },
    select: { ...CHAMPS_USER, mot_de_passe_hash: true },
  });
  const valide = await verifierMotDePasse(mot_de_passe, trouve ? trouve.mot_de_passe_hash : await obtenirHashFactice());
  if (!trouve || !valide) {
    await securite.noterEchec({ utilisateur: trouve, type: 'mot_de_passe' });
    throw erreurIdentifiants();
  }

  const { mot_de_passe_hash, ...user } = trouve; // eslint-disable-line no-unused-vars
  // Admin : 2FA obligatoire, la session n'est ouverte qu'après le code (ou l'activation).
  if (user.role === 'admin') return deuxFacteurs.etapeConnexionAdmin(user);
  return ouvrirSession(user, contexte);
}

// Session complète : jeton d'accès, compte public et boutique (null pour un admin).
// `contexte` = { appareil, userAgent } de la requête : contrôle « nouvel appareil ».
async function ouvrirSession(user, contexte = {}) {
  await securite.verifierAppareil({ utilisateur: user, ...contexte });
  const compte = Object.fromEntries(Object.keys(CHAMPS_USER).map((k) => [k, user[k]]));
  return { token: signerJeton({ sub: user.id, role: user.role }), user: versCompte(compte), boutique: await boutiqueDe(user.id) };
}

async function profil(user) {
  return { user: versCompte(user), boutique: await boutiqueDe(user.id) };
}

async function modifierProfil(userId, { nom, telephone }) {
  const avant = await prismaAdmin.utilisateur.findUnique({ where: { id: userId }, select: { telephone: true } });
  const user = await prismaAdmin.utilisateur.update({
    where: { id: userId },
    data: { ...(nom !== undefined && { nom }), ...(telephone !== undefined && { telephone }) },
    select: CHAMPS_USER,
  });
  if (telephone !== undefined) await securite.telephoneModifie({ utilisateur: user, ancien: avant?.telephone, nouveau: user.telephone });
  return { user: versCompte(user) };
}

// 400 (et non 401) si l'actuel est faux : le frontend ne doit pas déconnecter l'utilisateur.
async function changerMotDePasse(userId, { actuel, nouveau }) {
  const trouve = await prismaAdmin.utilisateur.findUnique({ where: { id: userId }, select: { mot_de_passe_hash: true } });
  if (!trouve || !(await verifierMotDePasse(actuel, trouve.mot_de_passe_hash))) {
    throw new AppError('Mot de passe actuel incorrect.', 400, 'MOT_DE_PASSE_INCORRECT');
  }
  const hash = await hacherMotDePasse(nouveau);
  const user = await prismaAdmin.$transaction(async (tx) => {
    const modifie = await tx.utilisateur.update({
      where: { id: userId },
      data: {
        mot_de_passe_hash: hash,
        mot_de_passe_modifie_le: new Date(),
        // Un lien de réinitialisation demandé avant le changement ne doit plus fonctionner.
        reset_token_hash: null,
        reset_token_expire: null,
      },
      select: { id: true, role: true, nom: true },
    });
    await evenements.motDePasseModifie(tx, { utilisateur_id: modifie.id, nom: modifie.nom });
    return modifie;
  });
  // Les anciens jetons sont désormais refusés par protect : on renvoie un jeton neuf pour la session courante.
  return { message: 'Mot de passe modifié.', token: signerJeton({ sub: user.id, role: user.role }) };
}

const MESSAGE_LIEN_ENVOYE = 'Si un compte existe pour cet email, un lien de réinitialisation vient d’être envoyé.';
// Réponse identique que le compte existe ou non. Seul le SHA-256 du jeton est stocké.
async function demanderReinitialisation({ email }) {
  const finAuPlusTot = Date.now() + DUREE_MIN_REPONSE_OUBLI_MS;
  try {
    await traiterDemandeReinitialisation(email);
  } finally {
    await patienterJusqua(finAuPlusTot);
  }
  return { message: MESSAGE_LIEN_ENVOYE };
}

async function traiterDemandeReinitialisation(email) {
  const trouve = await prismaAdmin.utilisateur.findUnique({ where: { email }, select: { id: true, nom: true } });
  if (!trouve) return;

  const jeton = randomBytes(32).toString('base64url');
  const maintenant = Date.now();
  try {
    await prismaAdmin.$transaction(async (tx) => {
      // Un jeton émis il y a moins de 2 min (expire > maintenant + 1 h - 2 min) bloque la demande ; la garde est
      // dans l'UPDATE, donc deux demandes simultanées ne créent qu'un seul jeton et un seul email.
      const { count } = await tx.utilisateur.updateMany({
        where: {
          id: trouve.id,
          OR: [{ reset_token_expire: null }, { reset_token_expire: { lte: new Date(maintenant + HEURE_MS - DELAI_ENTRE_DEMANDES_MS) } }],
        },
        data: { reset_token_hash: hacherJeton(jeton), reset_token_expire: new Date(maintenant + HEURE_MS) },
      });
      if (count === 0) return;
      // L'UPDATE ci-dessus verrouille la ligne de l'utilisateur jusqu'à la fin de la transaction : le décompte est donc
      // sérialisé par compte. Au-delà du plafond on annule la transaction (le jeton n'est pas remplacé) sans rien enfiler.
      const envoyes = await tx.notification.count({
        where: {
          type: 'auth.mot_de_passe_oublie',
          destinataire_utilisateur_id: trouve.id,
          cree_le: { gt: new Date(maintenant - HEURE_MS) },
        },
      });
      if (envoyes >= MAX_REINITIALISATIONS_PAR_HEURE) throw PLAFOND_ATTEINT;
      await evenements.motDePasseOublie(tx, { utilisateur_id: trouve.id, nom: trouve.nom, jeton });
    });
  } catch (err) {
    if (err !== PLAFOND_ATTEINT) throw err;
  }
}

// Usage unique : l'updateMany est gardé par le hash et l'expiration, un second appel ne trouve plus rien.
// L'alerte « mot de passe modifié » est enfilée dans la même transaction.
async function reinitialiserMotDePasse({ jeton, mot_de_passe }) {
  const hash = await hacherMotDePasse(mot_de_passe);
  const invalide = () => new AppError('Lien de réinitialisation invalide ou expiré.', 400, 'JETON_INVALIDE');
  await prismaAdmin.$transaction(async (tx) => {
    const garde = { reset_token_hash: hacherJeton(jeton), reset_token_expire: { gt: new Date() } };
    const trouve = await tx.utilisateur.findFirst({ where: garde, select: { id: true, nom: true } });
    if (!trouve) throw invalide();
    const { count } = await tx.utilisateur.updateMany({
      where: { id: trouve.id, ...garde },
      data: { mot_de_passe_hash: hash, reset_token_hash: null, reset_token_expire: null, mot_de_passe_modifie_le: new Date() },
    });
    if (count === 0) throw invalide();
    await evenements.motDePasseModifie(tx, { utilisateur_id: trouve.id, nom: trouve.nom });
  });
  return { message: 'Mot de passe modifié. Vous pouvez vous connecter.' };
}

// Usage unique : l'updateMany est gardé par le hash et l'expiration, un second clic ne trouve plus rien.
async function confirmerEmail({ jeton }) {
  const { count } = await prismaAdmin.utilisateur.updateMany({
    where: { verif_email_hash: hacherJeton(jeton), verif_email_expire: { gt: new Date() } },
    data: { email_verifie_le: new Date(), verif_email_hash: null, verif_email_expire: null },
  });
  if (count === 0) {
    throw new AppError('Ce lien de confirmation n\'est plus valable. Demandez-en un nouveau depuis votre tableau de bord.', 400, 'LIEN_INVALIDE');
  }
  return { message: 'Adresse email confirmée : votre boutique est maintenant visible.' };
}

// Renvoi demandé depuis le tableau de bord. Même garde que la réinitialisation : 2 min entre deux envois
// (vérifiée dans l'UPDATE, donc deux clics simultanés n'envoient qu'un email) et plafond sur 24 h glissantes.
async function renvoyerConfirmation(user) {
  if (user.email_verifie_le) return { message: 'Votre adresse email est déjà confirmée.' };
  const tropTot = () => new AppError('Un email vient d\'être envoyé. Patientez quelques minutes avant d\'en demander un autre.', 429, 'TROP_DE_REQUETES');
  const maintenant = Date.now();
  const { jeton, data } = nouveauJetonConfirmation();
  try {
    await prismaAdmin.$transaction(async (tx) => {
      const { count } = await tx.utilisateur.updateMany({
        where: {
          id: user.id,
          email_verifie_le: null,
          OR: [
            { verif_email_expire: null },
            { verif_email_expire: { lte: new Date(maintenant + VALIDITE_CONFIRMATION_MS - DELAI_ENTRE_DEMANDES_MS) } },
          ],
        },
        data,
      });
      if (count === 0) throw tropTot();
      const envoyes = await tx.notification.count({
        where: { type: 'auth.confirmation_email', destinataire_utilisateur_id: user.id, cree_le: { gt: new Date(maintenant - 24 * HEURE_MS) } },
      });
      if (envoyes >= MAX_CONFIRMATIONS_PAR_JOUR) throw PLAFOND_CONFIRMATION;
      await evenements.confirmationEmail(tx, { utilisateur_id: user.id, nom: user.nom, jeton });
    });
  } catch (err) {
    if (err === PLAFOND_CONFIRMATION) {
      throw new AppError('Trop d\'emails envoyés aujourd\'hui. Réessayez demain ou vérifiez vos courriers indésirables.', 429, 'TROP_DE_REQUETES');
    }
    throw err;
  }
  return { message: 'Email de confirmation envoyé.' };
}

// Utilisé par le middleware protect : null si l'id est invalide ou l'utilisateur supprimé.
// iat (secondes) : un jeton émis avant le dernier changement de mot de passe est refusé.
async function trouverUtilisateurActif(id, iat) {
  if (typeof id !== 'string' || !UUID_REGEX.test(id)) return null;
  const trouve = await prismaAdmin.utilisateur.findUnique({ where: { id }, select: { ...CHAMPS_USER, mot_de_passe_modifie_le: true } });
  if (!trouve) return null;
  const { mot_de_passe_modifie_le, ...user } = trouve;
  const emisAvant = (date) => !(iat >= Math.floor(date.getTime() / 1000));
  if (mot_de_passe_modifie_le && emisAvant(mot_de_passe_modifie_le)) return null;
  // Admin : 2FA obligatoire ; une session antérieure à son activation (ou sans 2FA) est refusée.
  if (user.role === 'admin' && (!user.totp_active_le || emisAvant(user.totp_active_le))) return null;
  return user;
}

module.exports = {
  inscrire, connecter, profil, modifierProfil, changerMotDePasse, demanderReinitialisation, reinitialiserMotDePasse,
  confirmerEmail, renvoyerConfirmation, ouvrirSession,
  trouverUtilisateurActif,
};
