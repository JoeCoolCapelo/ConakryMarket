// Modèles d'emails : une fonction pure par type, qui renvoie { sujet, texte, html }.
// Toute donnée variable est échappée en HTML ; le sujet est réduit à une ligne (200 caractères).
//
// Données d'entrée :
//  - commandeCreeeMarchand / commandeCreeeClient / commandeStatut :
//      { boutique_nom, boutique_slug, numero, total (bigint|number), client_nom, jeton_suivi,
//        articles: [{ nom, quantite, prix_unitaire }], statut (commandeStatut seulement) }
//  - abonnementSoumis : { boutique_nom, formule_nom }
//  - abonnementValide : { boutique_nom, date_fin (Date), reactivation (bool) }
//  - abonnementRefuse : { boutique_nom, note_admin }
//  - abonnementAlerte / abonnementSuspendu : { boutique_nom, echeance (Date) }
//  - boutiqueBloquee : { boutique_nom, motif }
//  - boutiqueDebloquee : { boutique_nom }
//  - motDePasseOublie : { nom, jeton }
//  - motDePasseModifie : { nom }
//  - bienvenue : { nom, boutique_nom, boutique_slug, date_fin_essai (Date), duree_essai_jours, jeton }
//  - confirmationEmail : { nom, jeton }
const { echapperHtml: h, ligneSujet, formaterGnf, lienFrontend } = require('./format');

const date = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

// Assemble un email : `lignes` est une liste de paragraphes (texte brut), `lien` un { libelle, url } optionnel.
// Habillage commun : logo et nom de la plateforme en tête, bouton orange pour le lien, pied de page.
// Styles en ligne et tableaux : seule mise en page fiable dans Gmail, Outlook et les applis mobiles.
const ORANGE = '#EA580C';
const POLICE = "font-family:Arial,Helvetica,sans-serif;";

function habiller(contenu) {
  const logo = h(lienFrontend('/logo.jpg'));
  return `<div style="margin:0;padding:24px 12px;background:#F5F5F4;${POLICE}">`
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #E7E5E4;">'
    + '<tr><td style="padding:24px 28px 8px;">'
    + `<img src="${logo}" width="48" height="48" alt="ConakryMarket" style="display:inline-block;vertical-align:middle;border-radius:12px;border:0;">`
    + `<span style="display:inline-block;vertical-align:middle;margin-left:12px;font-size:20px;font-weight:bold;color:#1C1917;">Conakry<span style="color:${ORANGE};">Market</span></span>`
    + '</td></tr>'
    + `<tr><td style="padding:8px 28px 24px;font-size:15px;line-height:1.6;color:#292524;">${contenu}</td></tr>`
    + '<tr><td style="padding:16px 28px;border-top:1px solid #E7E5E4;font-size:12px;line-height:1.5;color:#78716C;">'
    + 'ConakryMarket, votre boutique en ligne à Conakry.</td></tr>'
    + '</table></div>';
}

function composer(sujet, lignes, { lien, liste, listeNumerotee = false } = {}) {
  const texteListe = liste ? ['', ...liste.map((l, i) => `${listeNumerotee ? `${i + 1}.` : '-'} ${l}`)] : [];
  const texte = [...lignes, ...texteListe, ...(lien ? ['', `${lien.libelle} : ${lien.url}`] : []), '', 'ConakryMarket'].join('\n');
  const balise = listeNumerotee ? 'ol' : 'ul';
  const htmlListe = liste
    ? `<${balise} style="margin:0 0 16px;padding-left:22px;">${liste.map((l) => `<li style="margin:0 0 6px;">${h(l)}</li>`).join('')}</${balise}>`
    : '';
  const htmlLien = lien
    ? `<p style="margin:24px 0 8px;"><a href="${h(lien.url)}" style="display:inline-block;background:${ORANGE};color:#FFFFFF;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px;">${h(lien.libelle)}</a></p>`
      + `<p style="margin:0;font-size:12px;color:#78716C;word-break:break-all;">${h(lien.url)}</p>`
    : '';
  const paragraphes = lignes.map((l) => `<p style="margin:0 0 14px;">${h(l)}</p>`).join('');
  return { sujet: ligneSujet(sujet), texte, html: habiller(`${paragraphes}${htmlListe}${htmlLien}`) };
}

const lienSuivi = (c) => lienFrontend(`/b/${encodeURIComponent(c.boutique_slug)}/suivi/${encodeURIComponent(c.jeton_suivi)}`);
const articlesCommande = (c) => (c.articles || []).map((a) => `${a.quantite} x ${a.nom} (${formaterGnf(a.prix_unitaire)})`);

function commandeCreeeMarchand(c) {
  return composer(`Nouvelle commande n° ${c.numero} - ${c.boutique_nom}`, [
    `Vous avez reçu la commande n° ${c.numero} de ${c.client_nom} sur ${c.boutique_nom}.`,
    `Total : ${formaterGnf(c.total)}`,
  ], { liste: articlesCommande(c), lien: { libelle: 'Gérer mes commandes', url: lienFrontend('/dashboard/commandes') } });
}

function commandeCreeeClient(c) {
  return composer(`Votre commande n° ${c.numero} chez ${c.boutique_nom}`, [
    `Bonjour ${c.client_nom}, ${c.boutique_nom} a bien reçu votre commande n° ${c.numero}.`,
    `Total : ${formaterGnf(c.total)}`,
  ], { liste: articlesCommande(c), lien: { libelle: 'Suivre ma commande', url: lienSuivi(c) } });
}

const LIBELLES_STATUT = { nouvelle: 'nouvelle', confirmee: 'confirmée', payee: 'payée', livree: 'livrée', annulee: 'annulée' };

function commandeStatut(c) {
  const statut = LIBELLES_STATUT[c.statut] ?? c.statut;
  return composer(`Commande n° ${c.numero} : ${statut} - ${c.boutique_nom}`, [
    `Bonjour ${c.client_nom}, votre commande n° ${c.numero} chez ${c.boutique_nom} est maintenant : ${statut}.`,
  ], { lien: { libelle: 'Suivre ma commande', url: lienSuivi(c) } });
}

function abonnementSoumis(b) {
  return composer(`Paiement d'abonnement à vérifier - ${b.boutique_nom}`, [
    `La boutique ${b.boutique_nom} a soumis un paiement pour la formule ${b.formule_nom}.`,
  ], { lien: { libelle: 'Traiter la demande', url: lienFrontend('/admin/abonnements') } });
}

function abonnementValide(b) {
  const lignes = [
    `Votre abonnement pour ${b.boutique_nom} est validé, jusqu'au ${date(b.date_fin)}.`,
  ];
  if (b.reactivation) {
    lignes.push('Votre boutique est de nouveau active : vous disposez de 72 h pour traiter les anciennes commandes en attente.');
  }
  return composer(`Abonnement validé - ${b.boutique_nom}`, lignes);
}

function abonnementRefuse(b) {
  return composer(`Paiement d'abonnement refusé - ${b.boutique_nom}`, [
    `Votre demande d'abonnement pour ${b.boutique_nom} a été refusée.`,
    `Motif : ${b.note_admin}`,
  ]);
}

function abonnementAlerte(b) {
  return composer(`Votre abonnement expire bientôt - ${b.boutique_nom}`, [
    `L'abonnement de ${b.boutique_nom} arrive à échéance le ${date(b.echeance)}.`,
    'Renouvelez-le pour que votre boutique reste visible.',
  ], { lien: { libelle: 'Renouveler mon abonnement', url: lienFrontend('/dashboard/abonnement') } });
}

function abonnementSuspendu(b) {
  return composer(`Boutique suspendue - ${b.boutique_nom}`, [
    `L'abonnement de ${b.boutique_nom} a expiré le ${date(b.echeance)} : la boutique est suspendue.`,
    'Soumettez un nouveau paiement pour la réactiver.',
  ], { lien: { libelle: 'Réactiver ma boutique', url: lienFrontend('/dashboard/abonnement') } });
}

function boutiqueBloquee(b) {
  return composer(`Boutique bloquée - ${b.boutique_nom}`, [
    `Votre boutique ${b.boutique_nom} a été bloquée par l'administration.`,
    `Motif : ${b.motif}`,
  ]);
}

function boutiqueDebloquee(b) {
  return composer(`Boutique débloquée - ${b.boutique_nom}`, [
    `Votre boutique ${b.boutique_nom} a été débloquée par l'administration.`,
  ]);
}

function motDePasseOublie(d) {
  return composer('Réinitialisation de votre mot de passe', [
    `Bonjour ${d.nom}, vous avez demandé la réinitialisation de votre mot de passe.`,
    'Ce lien est valable 1 heure. Si vous n\'êtes pas à l\'origine de cette demande, ignorez cet email.',
  // Jeton après « # » : jamais envoyé au serveur (absent des journaux HTTP) ni transmis dans l'en-tête Referer.
  ], { lien: { libelle: 'Choisir un nouveau mot de passe', url: lienFrontend(`/reinitialiser-mot-de-passe#${encodeURIComponent(d.jeton)}`) } });
}

// Alerte après tout changement de mot de passe (réinitialisation ou depuis le profil) : le titulaire voit
// tout de suite si quelqu'un d'autre a pris la main sur son compte.
function motDePasseModifie(d) {
  return composer('Votre mot de passe a été modifié', [
    `Bonjour ${d.nom}, le mot de passe de votre compte ConakryMarket vient d'être modifié.`,
    'Si c\'est bien vous, vous n\'avez rien à faire.',
    'Si ce n\'est pas vous, choisissez tout de suite un nouveau mot de passe avec le lien ci-dessous : vos autres sessions seront déconnectées.',
  ], { lien: { libelle: 'Sécuriser mon compte', url: lienFrontend('/mot-de-passe-oublie') } });
}

// Lien de confirmation de l'adresse : jeton après « # » (jamais envoyé au serveur ni dans l'en-tête Referer).
const lienConfirmation = (jeton) => lienFrontend(`/confirmer-email#${encodeURIComponent(jeton)}`);

// Envoyé à la création de la boutique (inscription du vendeur). Porte le lien de confirmation de l'adresse :
// la boutique reste cachée au public tant qu'elle n'est pas confirmée.
function bienvenue(d) {
  const vitrine = lienFrontend(`/b/${encodeURIComponent(d.boutique_slug)}`);
  return composer(`Bienvenue sur ConakryMarket - ${d.boutique_nom}`, [
    `Bienvenue ${d.nom} ! Votre boutique ${d.boutique_nom} est créée.`,
    `Son adresse, à partager avec vos clients : ${vitrine}`,
    `Votre essai gratuit dure ${d.duree_essai_jours} jours, jusqu'au ${date(d.date_fin_essai)}. Profitez-en pour tout essayer.`,
    'Confirmez d\'abord votre adresse email avec le bouton ci-dessous (lien valable 48 heures) : votre boutique ne sera visible par vos clients qu\'après cette confirmation.',
    'Pour bien démarrer :',
  ], {
    liste: [
      'Ajoutez votre logo, votre couleur et vos photos dans Réglages.',
      'Mettez en ligne vos premiers produits, avec de belles photos et des prix clairs.',
      'Partagez l\'adresse de votre boutique sur WhatsApp, Facebook et TikTok.',
    ],
    listeNumerotee: true,
    lien: { libelle: 'Confirmer mon adresse', url: lienConfirmation(d.jeton) },
  });
}

const lienSecuriser = () => ({ libelle: 'Sécuriser mon compte', url: lienFrontend('/mot-de-passe-oublie') });

function echecsRepetes(d) {
  return composer('Tentatives de connexion sur votre compte', [
    `Bonjour ${d.nom}, plusieurs mots de passe incorrects viennent d'être tapés pour entrer dans votre compte ConakryMarket.`,
    'Si c\'est vous, vous n\'avez rien à faire.',
    'Si ce n\'est pas vous, quelqu\'un essaie peut-être de deviner votre mot de passe : choisissez-en un nouveau, long et difficile à deviner.',
  ], { lien: lienSecuriser() });
}

const ENTETE_WA = 'ConakryMarket — alerte sécurité :';

// Les alertes de l'admin portent aussi `whatsapp` : texte court, sans donnée personnelle.
const avecWhatsapp = (modele, texte) => ({ ...modele, whatsapp: `${ENTETE_WA} ${texte}` });

function adminVise(d) {
  const quoi = d.type === 'code_2fa' ? 'un code de double authentification incorrect' : 'un mot de passe incorrect';
  return avecWhatsapp(composer('Alerte sécurité : compte admin visé', [
    `Une tentative de connexion à un compte administrateur a échoué (${quoi}).`,
    'Si ce n\'est pas vous, changez le mot de passe du compte admin. Les autres tentatives de l\'heure ne déclenchent pas de nouvel email.',
  ], { lien: lienSecuriser() }), `connexion ratée sur un compte admin (${d.type === 'code_2fa' ? 'code 2FA' : 'mot de passe'} incorrect). Détails par email.`);
}

function attaqueMasse(d) {
  return avecWhatsapp(composer('Alerte sécurité : attaque en cours', [
    `${d.echecs} échecs de connexion en 10 minutes sur ConakryMarket, visant ${d.comptes} compte(s) existant(s).`,
    'Un robot essaie probablement des mots de passe volés. Les comptes restent protégés par les limites de tentatives ; surveillez les prochaines alertes.',
  ]), `${d.echecs} échecs de connexion en 10 min (${d.comptes} compte(s) visé(s)). Détails par email.`);
}

function nouvelAppareil(d) {
  return composer('Nouvelle connexion à votre compte', [
    `Bonjour ${d.nom}, une connexion à votre compte ConakryMarket vient d'avoir lieu depuis un appareil que nous ne connaissions pas.`,
    `Appareil : ${d.appareil}. Date : ${d.le}.`,
    'Si c\'est vous, vous n\'avez rien à faire.',
    'Si ce n\'est pas vous, choisissez tout de suite un nouveau mot de passe : vos autres sessions seront déconnectées.',
  ], { lien: lienSecuriser() });
}

function adminNouvelAppareil(d) {
  return avecWhatsapp(composer('Alerte sécurité : connexion admin depuis un nouvel appareil', [
    `Un compte administrateur vient de se connecter depuis un nouvel appareil (${d.appareil}, le ${d.le}).`,
    'Si ce n\'est pas vous, changez le mot de passe du compte admin et désactivez puis réactivez la double authentification.',
  ], { lien: lienSecuriser() }), `connexion admin depuis un nouvel appareil (${d.appareil}). Si ce n'est pas vous, agissez vite.`);
}

function admin2faDesactive() {
  return avecWhatsapp(composer('Double authentification admin désactivée', [
    'La double authentification d\'un compte administrateur vient d\'être désactivée.',
  ]), 'la double authentification d\'un compte admin vient d\'être désactivée. Si ce n\'est pas vous, agissez vite.');
}

function telephoneModifie(d) {
  return composer('Votre numéro de téléphone a été modifié', [
    `Bonjour ${d.nom}, le numéro de téléphone de votre compte ConakryMarket a été modifié.`,
    `Ancien numéro : ${d.ancien || 'aucun'}. Nouveau numéro : ${d.nouveau || 'aucun'}.`,
    'Si ce n\'est pas vous, changez votre mot de passe puis remettez le bon numéro dans votre profil.',
  ], { lien: lienSecuriser() });
}

function deuxFacteursActive(d) {
  return composer('Double authentification activée', [
    `Bonjour ${d.nom}, la double authentification vient d'être activée sur votre compte ConakryMarket.`,
    'Gardez vos codes de secours en lieu sûr : ils vous permettent d\'entrer si vous perdez votre téléphone.',
    'Si ce n\'est pas vous, changez tout de suite votre mot de passe.',
  ], { lien: { libelle: 'Sécuriser mon compte', url: lienFrontend('/mot-de-passe-oublie') } });
}

function deuxFacteursDesactive(d) {
  return composer('Double authentification désactivée', [
    `Bonjour ${d.nom}, la double authentification vient d'être désactivée sur votre compte ConakryMarket.`,
    'Elle vous sera redemandée à la prochaine connexion.',
    'Si ce n\'est pas vous, changez tout de suite votre mot de passe.',
  ], { lien: { libelle: 'Sécuriser mon compte', url: lienFrontend('/mot-de-passe-oublie') } });
}

// Renvoi du lien de confirmation, demandé depuis le tableau de bord.
function confirmationEmail(d) {
  return composer('Confirmez votre adresse email', [
    `Bonjour ${d.nom}, confirmez votre adresse email pour publier votre boutique sur ConakryMarket.`,
    'Ce lien est valable 48 heures. Si vous n\'êtes pas à l\'origine de cette demande, ignorez cet email.',
  ], { lien: { libelle: 'Confirmer mon adresse', url: lienConfirmation(d.jeton) } });
}

module.exports = {
  echecsRepetes, adminVise, attaqueMasse, nouvelAppareil, adminNouvelAppareil, admin2faDesactive, telephoneModifie,
  bienvenue, confirmationEmail, deuxFacteursActive, deuxFacteursDesactive,
  commandeCreeeMarchand, commandeCreeeClient, commandeStatut,
  abonnementSoumis, abonnementValide, abonnementRefuse, abonnementAlerte, abonnementSuspendu,
  boutiqueBloquee, boutiqueDebloquee, motDePasseOublie, motDePasseModifie,
};
