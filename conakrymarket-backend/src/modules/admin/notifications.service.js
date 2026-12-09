// Suivi des emails par l'admin (accès plateforme via prismaAdmin). Le contenu n'est jamais renvoyé :
// il peut contenir un lien de réinitialisation de mot de passe.
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');

const SELECTION = {
  id: true, type: true, sujet: true, statut: true, tentatives: true, erreur: true, cree_le: true, envoye_le: true, sensible: true,
  destinataire_email: true, destinataire_role: true, destinataire_utilisateur: { select: { email: true } },
};

// destinataire : l'adresse (celle du client, ou l'adresse actuelle de l'utilisateur) ou le rôle.
const forme = ({ destinataire_email, destinataire_role, destinataire_utilisateur, ...n }) => ({
  id: n.id,
  type: n.type,
  destinataire: destinataire_email ?? destinataire_utilisateur?.email ?? destinataire_role,
  sujet: n.sujet,
  statut: n.statut,
  tentatives: n.tentatives,
  erreur: n.erreur,
  cree_le: n.cree_le,
  envoye_le: n.envoye_le,
  sensible: n.sensible,
});

async function lister({ statut, type, page, par_page }) {
  const where = { ...(statut ? { statut } : {}), ...(type ? { type } : {}) };
  const [lignes, total] = await Promise.all([
    prismaAdmin.notification.findMany({
      where, select: SELECTION, orderBy: [{ cree_le: 'desc' }, { id: 'asc' }], skip: (page - 1) * par_page, take: par_page,
    }),
    prismaAdmin.notification.count({ where }),
  ]);
  return { notifications: lignes.map(forme), total, page, par_page };
}

// Seule une ligne en echec non sensible (son contenu a été supprimé) peut repartir.
async function renvoyer(id) {
  const { count } = await prismaAdmin.notification.updateMany({
    where: { id, statut: 'echec', sensible: false },
    data: { statut: 'en_attente', tentatives: 0, erreur: null, prochain_essai_le: new Date(), verrouille_jusqu_a: null },
  });
  const ligne = await prismaAdmin.notification.findUnique({ where: { id }, select: SELECTION });
  if (!ligne) throw new AppError('Notification introuvable.', 404, 'NOTIFICATION_INTROUVABLE');
  if (count === 0) {
    throw new AppError('Seule une notification en échec dont le contenu est conservé peut être renvoyée.', 409, 'NOTIFICATION_NON_RENVOYABLE');
  }
  return { notification: forme(ligne) };
}

module.exports = { lister, renvoyer };
