// File d'attente des notifications (outbox). `db` est le client de la transaction de l'action
// (tx de withBoutique ou de prismaAdmin.$transaction) : ce module n'importe jamais prismaAdmin.
// app_user n'a que INSERT : un seul INSERT ... ON CONFLICT DO NOTHING, sans RETURNING. Sans cible de conflit
// (la seule contrainte d'unicité métier est cle_unicite) : une cible exige le droit SELECT sur la colonne.
const { AppError } = require('../../core/errors');
const { ligneSujet } = require('./format');

function lireDestinataire(destinataire) {
  const formes = [
    destinataire && destinataire.email !== undefined ? ['email', destinataire.email] : null,
    destinataire && destinataire.utilisateur_id !== undefined ? ['utilisateur_id', destinataire.utilisateur_id] : null,
    destinataire && destinataire.role !== undefined ? ['role', destinataire.role] : null,
  ].filter(Boolean);
  if (formes.length !== 1 || typeof formes[0][1] !== 'string' || !formes[0][1]
    || (formes[0][0] === 'role' && formes[0][1] !== 'admin')) {
    throw new AppError('Destinataire de notification invalide', 500, 'NOTIFICATION_DESTINATAIRE_INVALIDE');
  }
  return {
    email: destinataire.email ?? null,
    utilisateur_id: destinataire.utilisateur_id ?? null,
    role: destinataire.role ?? null,
  };
}

async function enfiler(db, { type, destinataire, modele, cle = null, sensible = false, canal = 'email' }) {
  const d = lireDestinataire(destinataire);
  await db.$executeRaw`
    INSERT INTO notifications
      (id, type, destinataire_email, destinataire_utilisateur_id, destinataire_role,
       sujet, contenu, contenu_html, cle_unicite, sensible, canal, modifie_le)
    VALUES
      (gen_random_uuid(), ${type}, ${d.email}, ${d.utilisateur_id}::uuid, ${d.role},
       ${ligneSujet(modele.sujet)}, ${modele.texte}, ${modele.html}, ${cle}, ${sensible}, ${canal}, now())
    ON CONFLICT DO NOTHING`;
}

module.exports = { enfiler };
