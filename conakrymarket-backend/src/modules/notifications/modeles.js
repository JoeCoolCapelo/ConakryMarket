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
const { echapperHtml: h, ligneSujet, formaterGnf, lienFrontend } = require('./format');

const date = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

// Assemble un email : `lignes` est une liste de paragraphes (texte brut), `lien` un { libelle, url } optionnel.
function composer(sujet, lignes, { lien, liste } = {}) {
  const texteListe = liste ? ['', ...liste.map((l) => `- ${l}`)] : [];
  const texte = [...lignes, ...texteListe, ...(lien ? ['', `${lien.libelle} : ${lien.url}`] : []), '', 'ConakryMarket'].join('\n');
  const htmlListe = liste ? `<ul>${liste.map((l) => `<li>${h(l)}</li>`).join('')}</ul>` : '';
  const htmlLien = lien ? `<p><a href="${h(lien.url)}">${h(lien.libelle)}</a><br>${h(lien.url)}</p>` : '';
  const html = `<div>${lignes.map((l) => `<p>${h(l)}</p>`).join('')}${htmlListe}${htmlLien}<p>ConakryMarket</p></div>`;
  return { sujet: ligneSujet(sujet), texte, html };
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

module.exports = {
  commandeCreeeMarchand, commandeCreeeClient, commandeStatut,
  abonnementSoumis, abonnementValide, abonnementRefuse, abonnementAlerte, abonnementSuspendu,
  boutiqueBloquee, boutiqueDebloquee, motDePasseOublie, motDePasseModifie,
};
