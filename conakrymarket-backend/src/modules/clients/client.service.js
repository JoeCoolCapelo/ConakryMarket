// Fiches clients de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { formeListe } = require('../commandes/commande.service');

const { analyserRecherche } = require('../../core/recherche');

const DERNIERES_COMMANDES = 20;

const formeClient = (c) => ({
  id: c.id, nom: c.nom, telephone: c.telephone, email: c.email, adresse: c.adresse,
  nb_commandes: c.nb_commandes, total_achats: c.total_achats,
});

async function lister(boutique, q) {
  return withBoutique(boutique.id, async (tx) => {
    const where = { boutique_id: boutique.id };
    if (q.q) {
      const r = analyserRecherche(q.q);
      if (r.chiffres) where.telephone = { contains: r.chiffres };
      else where.nom = { contains: r.reference !== undefined ? String(q.q).trim() : r.texte, mode: 'insensitive' };
    }
    const [lignes, total] = await Promise.all([
      tx.clientBoutique.findMany({
        where, orderBy: [{ total_achats: 'desc' }, { nom: 'asc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.par_page, take: q.par_page,
      }),
      tx.clientBoutique.count({ where }),
    ]);
    return { clients: lignes.map(formeClient), total, page: q.page, par_page: q.par_page };
  });
}

async function lire(boutique, id) {
  return withBoutique(boutique.id, async (tx) => {
    const client = await tx.clientBoutique.findFirst({ where: { id, boutique_id: boutique.id } });
    if (!client) throw new AppError('Client introuvable.', 404, 'CLIENT_INTROUVABLE');
    const commandes = await tx.commande.findMany({
      where: { boutique_id: boutique.id, client_id: id },
      orderBy: [{ cree_le: 'desc' }, { numero: 'desc' }],
      take: DERNIERES_COMMANDES,
    });
    return { client: formeClient(client), commandes: commandes.map(formeListe) };
  });
}

module.exports = { lister, lire };
