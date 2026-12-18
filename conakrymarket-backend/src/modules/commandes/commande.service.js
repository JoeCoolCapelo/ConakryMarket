// Commandes de la boutique du marchand connecté (spec §6.6). Tout passe par withBoutique (RLS).
const { prixNormal, promotionDe } = require('../promotions/commandePromo');
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { formaterReference } = require('./reference');
const { transitionAutorisee } = require('./transitions');
const { analyserRecherche, numeroValide } = require('../../core/recherche');
const evenements = require('../notifications/evenements');
const { contenuRecu, chargerLogoBoutique, chargerPhotosArticles, genererRecuPdf } = require('./recuPdf');


const introuvable = () => new AppError('Commande introuvable.', 404, 'COMMANDE_INTROUVABLE');
const conflit = () => new AppError(
  'Le statut de la commande a changé entre-temps. Rechargez-la puis réessayez.', 409, 'STATUT_CONFLIT'
);

const formeListe = (c) => ({
  id: c.id, numero: c.numero, reference: formaterReference(c.numero), client_nom: c.client_nom,
  client_telephone: c.client_telephone, montant_total: c.montant_total, mode_paiement: c.mode_paiement,
  statut: c.statut, cree_le: c.cree_le,
});

// Recherche : « CMD-0002 » vise le numéro exact seulement ; des chiffres (téléphone saisi avec
// espaces, +224, 00224…) visent le numéro de commande égal OU le téléphone ; sinon nom du client.
function filtreRecherche(q) {
  const r = analyserRecherche(q);
  if (r.reference !== undefined) return { numero: numeroValide(r.reference) ? r.reference : -1 };
  if (r.chiffres) {
    const ou = [{ client_telephone: { contains: r.chiffres } }];
    const n = Number(r.chiffres);
    if (numeroValide(n)) ou.push({ numero: n });
    return { OR: ou };
  }
  return { client_nom: { contains: r.texte, mode: 'insensitive' } };
}

async function lister(boutique, q) {
  return withBoutique(boutique.id, async (tx) => {
    const where = { boutique_id: boutique.id };
    if (q.statut) where.statut = q.statut;
    if (q.q) Object.assign(where, filtreRecherche(q.q));
    const [lignes, total] = await Promise.all([
      tx.commande.findMany({
        where, orderBy: [{ cree_le: 'desc' }, { numero: 'desc' }], skip: (q.page - 1) * q.par_page, take: q.par_page,
      }),
      tx.commande.count({ where }),
    ]);
    return { commandes: lignes.map(formeListe), total, page: q.page, par_page: q.par_page };
  });
}

// Détail complet d'une commande de la boutique, ou 404.
async function chargerDetail(tx, boutiqueId, id) {
  const c = await tx.commande.findFirst({
    where: { id, boutique_id: boutiqueId },
    include: {
      // La photo vient du produit encore existant (la commande n'en garde pas de copie).
      articles: { orderBy: { nom: 'asc' }, include: { produit: { select: { images: true } } } },
      historique: { orderBy: { date: 'asc' } },
    },
  });
  if (!c) throw introuvable();
  const { slug } = await tx.boutique.findUnique({ where: { id: boutiqueId }, select: { slug: true } });
  return {
    commande: {
      id: c.id, numero: c.numero, reference: formaterReference(c.numero), statut: c.statut,
      montant_total: c.montant_total, promotion: promotionDe(c), mode_paiement: c.mode_paiement, cree_le: c.cree_le, modifie_le: c.modifie_le,
      client: {
        id: c.client_id, nom: c.client_nom, telephone: c.client_telephone, email: c.client_email,
        ville: c.client_ville, quartier: c.client_quartier, details: c.client_details,
      },
      articles: c.articles.map((a) => ({
        id: a.id, produit_id: a.produit_id, nom: a.nom, prix_unitaire: a.prix_unitaire, prix_normal: prixNormal(a),
        quantite: a.quantite, sous_total: a.sous_total, image: a.produit?.images?.[0] ?? null,
      })),
      historique: c.historique.map((h) => ({ statut: h.statut, date: h.date, par: h.par })),
      lien_suivi: `/b/${slug}/suivi/${c.jeton_suivi}`,
    },
  };
}

async function lire(boutique, id) {
  return withBoutique(boutique.id, (tx) => chargerDetail(tx, boutique.id, id));
}

// Reçu PDF : seulement pour une commande payée ou livrée de la boutique.
const STATUTS_RECU = ['payee', 'livree'];
async function recu(boutique, id) {
  const { commande, infos } = await withBoutique(boutique.id, async (tx) => ({
    ...(await chargerDetail(tx, boutique.id, id)),
    infos: await tx.boutique.findUnique({
      where: { id: boutique.id },
      select: { nom: true, slug: true, telephone: true, whatsapp: true, ville: true, logo_url: true, couleur_principale: true },
    }),
  }));
  if (!STATUTS_RECU.includes(commande.statut)) {
    throw new AppError('Le reçu est disponible une fois la commande payée ou livrée.', 409, 'RECU_INDISPONIBLE');
  }
  const contenu = contenuRecu({ boutique: infos, commande, emisLe: new Date() });
  const [logoBoutique, photos] = await Promise.all([
    chargerLogoBoutique(infos.logo_url),
    chargerPhotosArticles(commande.articles.map((a) => a.image)),
  ]);
  const pdf = await genererRecuPdf({ contenu, logoBoutique, photos });
  return { nomFichier: contenu.nomFichier, pdf };
}

// Remise en stock et mise à jour de la fiche client d'une commande annulée.
// Verrouille les produits encore existants dans l'ordre des id (même ordre que la création),
// ne verrouille jamais la ligne boutiques.
async function annuler(tx, b, commande) {
  const articles = await tx.commandeArticle.findMany({
    where: { boutique_id: b, commande_id: commande.id, produit_id: { not: null } },
    select: { produit_id: true, quantite: true },
  });
  const quantites = new Map();
  for (const { produit_id, quantite } of articles) {
    quantites.set(produit_id, (quantites.get(produit_id) || 0) + quantite);
  }
  const ids = [...quantites.keys()];
  if (ids.length > 0) {
    const verrouilles = await tx.$queryRaw`SELECT id::text AS id FROM produits WHERE boutique_id = ${b}::uuid AND id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
    for (const { id } of verrouilles) {
      await tx.$executeRaw`UPDATE produits SET stock = stock + ${quantites.get(id)} WHERE id = ${id}::uuid AND boutique_id = ${b}::uuid`;
    }
  }
  if (commande.client_id) {
    await tx.$executeRaw`UPDATE clients_boutique SET nb_commandes = GREATEST(nb_commandes - 1, 0), total_achats = GREATEST(total_achats - ${commande.montant_total}, 0) WHERE id = ${commande.client_id}::uuid AND boutique_id = ${b}::uuid`;
  }
}

// Change le statut d'une commande. Appelé par le marchand (par = id utilisateur) ou par le
// système (par = 'systeme', attendu = statut que l'appelant croit actuel). Sans req.
async function changerStatut(boutiqueId, commandeId, vers, { par, attendu } = {}) {
  return withBoutique(boutiqueId, async (tx) => {
    const commande = await tx.commande.findFirst({
      where: { id: commandeId, boutique_id: boutiqueId },
      select: {
        id: true, statut: true, client_id: true, montant_total: true,
        numero: true, client_nom: true, client_email: true, jeton_suivi: true,
      },
    });
    if (!commande) throw introuvable();
    const actuel = commande.statut;
    if (attendu !== undefined && actuel !== attendu) throw conflit();
    if (!transitionAutorisee(actuel, vers)) {
      throw new AppError(`Transition impossible : ${actuel} → ${vers}.`, 409, 'TRANSITION_INVALIDE', { de: actuel, vers });
    }
    // Garde atomique : un changement concurrent déjà validé fait échouer celui-ci.
    const { count } = await tx.commande.updateMany({
      where: { id: commandeId, boutique_id: boutiqueId, statut: actuel }, data: { statut: vers },
    });
    if (count !== 1) throw conflit();
    await tx.commandeHistorique.create({
      data: { boutique_id: boutiqueId, commande_id: commandeId, statut: vers, par },
    });
    if (vers === 'annulee') await annuler(tx, boutiqueId, commande);
    if (commande.client_email) {
      const boutique = await tx.boutique.findUniqueOrThrow({
        where: { id: boutiqueId }, select: { nom: true, slug: true, proprietaire_id: true },
      });
      await evenements.commandeStatutChange(tx, { boutique, commande, statut: vers });
    }
    return chargerDetail(tx, boutiqueId, commandeId);
  });
}

module.exports = { lister, lire, recu, changerStatut, formeListe };
