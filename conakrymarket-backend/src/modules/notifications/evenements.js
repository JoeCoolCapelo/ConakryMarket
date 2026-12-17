// Événements métier -> notifications. Chaque fonction prend (db, données) : `db` est le client de la
// transaction de l'action (tx de withBoutique ou de prismaAdmin.$transaction), l'enfilement fait donc
// partie de l'action (annulé avec elle) et rien n'est envoyé ici. Ce module n'importe jamais prismaAdmin.
// Le commerçant est désigné par boutique.proprietaire_id (jamais de lecture de `utilisateurs` sous app_user).
const { enfiler } = require('./file');
const modeles = require('./modeles');
const whatsapp = require('./whatsapp');

const iso = (d) => new Date(d).toISOString();
const marchand = (boutique) => ({ utilisateur_id: boutique.proprietaire_id });

// boutique : { nom, slug, proprietaire_id } ; commande : { id, numero, montant_total, client_nom, client_email, jeton_suivi }
const donneesCommande = (boutique, commande, articles = []) => ({
  boutique_nom: boutique.nom, boutique_slug: boutique.slug, numero: commande.numero, total: commande.montant_total,
  client_nom: commande.client_nom, jeton_suivi: commande.jeton_suivi, articles,
});

// articles : [{ nom, quantite, prix_unitaire }]
async function commandeCreee(db, { boutique, commande, articles }) {
  const donnees = donneesCommande(boutique, commande, articles);
  await enfiler(db, {
    type: 'commande.creee', destinataire: marchand(boutique), modele: modeles.commandeCreeeMarchand(donnees),
    cle: `commande.creee:${commande.id}:marchand`,
  });
  if (commande.client_email) {
    await enfiler(db, {
      type: 'commande.creee', destinataire: { email: commande.client_email }, modele: modeles.commandeCreeeClient(donnees),
      cle: `commande.creee:${commande.id}:client`,
    });
  }
}

const STATUTS_NOTIFIES = new Set(['confirmee', 'payee', 'livree', 'annulee']);

async function commandeStatutChange(db, { boutique, commande, statut }) {
  if (!commande.client_email || !STATUTS_NOTIFIES.has(statut)) return;
  await enfiler(db, {
    type: 'commande.statut_change', destinataire: { email: commande.client_email },
    modele: modeles.commandeStatut({ ...donneesCommande(boutique, commande), statut }),
    cle: `commande.statut:${commande.id}:${statut}`,
  });
}

async function abonnementSoumis(db, { abonnement_id, boutique_nom, formule_nom }) {
  await enfiler(db, {
    type: 'abonnement.paiement_soumis', destinataire: { role: 'admin' },
    modele: modeles.abonnementSoumis({ boutique_nom, formule_nom }), cle: `abonnement.soumis:${abonnement_id}`,
  });
}

async function abonnementValide(db, { abonnement_id, boutique, date_fin, reactivation }) {
  await enfiler(db, {
    type: 'abonnement.valide', destinataire: marchand(boutique),
    modele: modeles.abonnementValide({ boutique_nom: boutique.nom, date_fin, reactivation }),
    cle: `abonnement.valide:${abonnement_id}`,
  });
}

async function abonnementRefuse(db, { abonnement_id, boutique, note_admin }) {
  await enfiler(db, {
    type: 'abonnement.refuse', destinataire: marchand(boutique),
    modele: modeles.abonnementRefuse({ boutique_nom: boutique.nom, note_admin }),
    cle: `abonnement.refuse:${abonnement_id}`,
  });
}

// Seules les transitions vers 'alerte' et 'suspendue' sont notifiées. echeance : date de fin concernée.
async function transitionAbonnement(db, { boutique, vers, echeance }) {
  if (vers === 'alerte') {
    await enfiler(db, {
      type: 'abonnement.alerte', destinataire: marchand(boutique),
      modele: modeles.abonnementAlerte({ boutique_nom: boutique.nom, echeance }),
      cle: `abonnement.alerte:${boutique.id}:${iso(echeance)}`,
    });
  } else if (vers === 'suspendue') {
    await enfiler(db, {
      type: 'abonnement.suspendu', destinataire: marchand(boutique),
      modele: modeles.abonnementSuspendu({ boutique_nom: boutique.nom, echeance }),
      cle: `abonnement.suspendu:${boutique.id}:${iso(echeance)}`,
    });
  }
}

async function boutiqueBloquee(db, { boutique, motif, bloquee_le }) {
  await enfiler(db, {
    type: 'boutique.bloquee', destinataire: marchand(boutique),
    modele: modeles.boutiqueBloquee({ boutique_nom: boutique.nom, motif }),
    cle: `boutique.bloquee:${boutique.id}:${iso(bloquee_le)}`,
  });
}

// bloquee_le : début de l'épisode de blocage qui prend fin (un email par épisode).
async function boutiqueDebloquee(db, { boutique, bloquee_le }) {
  await enfiler(db, {
    type: 'boutique.debloquee', destinataire: marchand(boutique),
    modele: modeles.boutiqueDebloquee({ boutique_nom: boutique.nom }),
    cle: `boutique.debloquee:${boutique.id}:${iso(bloquee_le)}`,
  });
}

// Lien de réinitialisation : sensible (le contenu est supprimé après l'envoi), sans déduplication (cle null).
async function motDePasseOublie(db, { utilisateur_id, nom, jeton }) {
  await enfiler(db, {
    type: 'auth.mot_de_passe_oublie', destinataire: { utilisateur_id },
    modele: modeles.motDePasseOublie({ nom, jeton }), cle: null, sensible: true,
  });
}

// Bienvenue au vendeur, enfilé dans la transaction d'inscription (rien n'est envoyé si l'inscription échoue).
// Sensible : il porte le lien de confirmation de l'adresse (contenu supprimé après l'envoi).
async function boutiqueCreee(db, { utilisateur, boutique, duree_essai_jours, jeton }) {
  await enfiler(db, {
    type: 'boutique.bienvenue', destinataire: { utilisateur_id: utilisateur.id },
    modele: modeles.bienvenue({
      nom: utilisateur.nom, boutique_nom: boutique.nom, boutique_slug: boutique.slug,
      date_fin_essai: boutique.date_fin_essai, duree_essai_jours, jeton,
    }),
    cle: `boutique.bienvenue:${boutique.id}`, sensible: true,
  });
}

// Renvoi du lien de confirmation de l'adresse : sensible, sans déduplication.
async function confirmationEmail(db, { utilisateur_id, nom, jeton }) {
  await enfiler(db, {
    type: 'auth.confirmation_email', destinataire: { utilisateur_id },
    modele: modeles.confirmationEmail({ nom, jeton }), cle: null, sensible: true,
  });
}

// Alertes de sécurité (voir modules/auth/securite.service.js). Les clés portent une tranche de temps :
// au plus une alerte par compte et par jour, ou par heure pour l'admin.
// Alerte d'attaque pour l'admin : email, et WhatsApp (texte court, sans donnée personnelle) si configuré.
async function alerteAdmin(db, { type, modele, cle = null, email = true }) {
  if (email) await enfiler(db, { type, destinataire: { role: 'admin' }, modele, cle });
  if (whatsapp.estActif()) {
    await enfiler(db, {
      type, destinataire: { role: 'admin' }, canal: 'whatsapp', cle: cle && `${cle}:wa`,
      modele: { sujet: modele.sujet, texte: modele.whatsapp, html: '' },
    });
  }
}

async function echecsRepetes(db, { utilisateur_id, nom, jour }) {
  await enfiler(db, {
    type: 'auth.echecs_repetes', destinataire: { utilisateur_id },
    modele: modeles.echecsRepetes({ nom }), cle: `auth.echecs_repetes:${utilisateur_id}:${jour}`,
  });
}

async function adminVise(db, { type, heure }) {
  await alerteAdmin(db, { type: 'securite.admin_vise', modele: modeles.adminVise({ type }), cle: `securite.admin_vise:${heure}` });
}

async function attaqueMasse(db, { echecs, comptes, heure }) {
  await alerteAdmin(db, { type: 'securite.attaque_masse', modele: modeles.attaqueMasse({ echecs, comptes }), cle: `securite.attaque_masse:${heure}` });
}

async function nouvelAppareil(db, { utilisateur_id, nom, appareil, le }) {
  await enfiler(db, { type: 'auth.nouvel_appareil', destinataire: { utilisateur_id }, modele: modeles.nouvelAppareil({ nom, appareil, le }) });
}

async function adminNouvelAppareil(db, { appareil, le }) {
  await alerteAdmin(db, { type: 'securite.admin_nouvel_appareil', modele: modeles.adminNouvelAppareil({ appareil, le }) });
}

// Le titulaire a déjà son email (deuxFacteursDesactive) : ici, seulement le WhatsApp de l'admin.
async function admin2faDesactive(db) {
  await alerteAdmin(db, { type: 'securite.admin_2fa_desactive', modele: modeles.admin2faDesactive(), email: false });
}

async function telephoneModifie(db, { utilisateur_id, nom, ancien, nouveau }) {
  await enfiler(db, { type: 'auth.telephone_modifie', destinataire: { utilisateur_id }, modele: modeles.telephoneModifie({ nom, ancien, nouveau }) });
}

// Alertes 2FA : le titulaire voit tout de suite si quelqu'un d'autre a modifié la protection de son compte.
async function deuxFacteursActive(db, { utilisateur_id, nom }) {
  await enfiler(db, { type: 'auth.2fa_active', destinataire: { utilisateur_id }, modele: modeles.deuxFacteursActive({ nom }), cle: null });
}

async function deuxFacteursDesactive(db, { utilisateur_id, nom }) {
  await enfiler(db, { type: 'auth.2fa_desactive', destinataire: { utilisateur_id }, modele: modeles.deuxFacteursDesactive({ nom }), cle: null });
}

async function motDePasseModifie(db, { utilisateur_id, nom }) {
  await enfiler(db, {
    type: 'auth.mot_de_passe_modifie', destinataire: { utilisateur_id },
    modele: modeles.motDePasseModifie({ nom }), cle: null,
  });
}

module.exports = {
  echecsRepetes, adminVise, attaqueMasse, nouvelAppareil, adminNouvelAppareil, admin2faDesactive, telephoneModifie,
  boutiqueCreee, confirmationEmail, deuxFacteursActive, deuxFacteursDesactive, motDePasseOublie, motDePasseModifie, commandeCreee, commandeStatutChange, abonnementSoumis, abonnementValide, abonnementRefuse,
  transitionAbonnement, boutiqueBloquee, boutiqueDebloquee,
};
