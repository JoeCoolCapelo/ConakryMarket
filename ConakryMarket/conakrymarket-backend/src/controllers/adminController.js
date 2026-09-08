const db = require('../config/db');
const AppError = require('../utils/AppError');
const { getCAParCategorie, getTopProduits, getCAParVille, getEvolutionMensuelle } = require('../services/aggregations');

exports.getGlobalStats = async (req, res, next) => {
  try {
    const totalUsersResult = await db.query("SELECT COUNT(*) FROM clients");
    const totalCommandesResult = await db.query("SELECT COUNT(*) FROM commandes");
    const totalProduitsResult = await db.query("SELECT COUNT(*) FROM produits WHERE actif = true");
    const totalClientsResult = await db.query("SELECT COUNT(*) FROM clients WHERE role = 'client'");
    const totalVendeursResult = await db.query("SELECT COUNT(*) FROM clients WHERE role = 'vendeur'");
    const commandesLivreesResult = await db.query("SELECT COUNT(*) FROM commandes WHERE statut = 'livré'");
    const commandesEnAttenteResult = await db.query("SELECT COUNT(*) FROM commandes WHERE statut = 'en_attente'");
    const commandesAnnuleesResult = await db.query("SELECT COUNT(*) FROM commandes WHERE statut = 'annulé'");

    const caResult = await db.query("SELECT SUM(montant_total) as ca FROM commandes WHERE statut != 'annulé'");
    const caGlobal = parseFloat(caResult.rows[0].ca || 0);

    const stockCritiqueResult = await db.query("SELECT COUNT(*) FROM produits WHERE stock < 10 AND actif = true");

    const { rows: dernierInscrit } = await db.query("SELECT nom, email, role, date_inscription FROM clients ORDER BY date_inscription DESC LIMIT 5");

    res.json({
      totalUsers: parseInt(totalUsersResult.rows[0].count, 10),
      totalCommandes: parseInt(totalCommandesResult.rows[0].count, 10),
      totalProduits: parseInt(totalProduitsResult.rows[0].count, 10),
      totalClients: parseInt(totalClientsResult.rows[0].count, 10),
      totalVendeurs: parseInt(totalVendeursResult.rows[0].count, 10),
      commandesLivrees: parseInt(commandesLivreesResult.rows[0].count, 10),
      commandesEnAttente: parseInt(commandesEnAttenteResult.rows[0].count, 10),
      commandesAnnulees: parseInt(commandesAnnuleesResult.rows[0].count, 10),
      caGlobal,
      stockCritique: parseInt(stockCritiqueResult.rows[0].count, 10),
      dernierInscrit: dernierInscrit || []
    });
  } catch (error) {
    next(error);
  }
};

exports.getAdminCACategories = async (req, res, next) => {
  try {
    const data = await getCAParCategorie(null);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getAdminTopProduits = async (req, res, next) => {
  try {
    const data = await getTopProduits(null);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getAdminCAVilles = async (req, res, next) => {
  try {
    const data = await getCAParVille(null);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getAdminEvolutionMensuelle = async (req, res, next) => {
  try {
    const data = await getEvolutionMensuelle(null);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getAdminStockCritique = async (req, res, next) => {
  try {
    const { rows: produits } = await db.query("SELECT pid, nom, categorie, stock, vendeur_uid, prix, images FROM produits WHERE stock < 10 AND actif = true ORDER BY stock ASC LIMIT 20");
    res.json(produits);
  } catch (error) {
    next(error);
  }
};

exports.getTopVendeurs = async (req, res, next) => {
  try {
    let queryStr = `
      SELECT p.vendeur_uid as _id, c.nom, c.email, SUM(ca.sous_total) as ca_vendeur, COUNT(ca.id) as nb_ventes
      FROM commande_articles ca
      INNER JOIN commandes cmd ON ca.commande_oid = cmd.oid
      INNER JOIN produits p ON ca.pid = p.pid
      INNER JOIN clients c ON p.vendeur_uid = c.uid
      WHERE cmd.statut = 'livré'
      GROUP BY p.vendeur_uid, c.nom, c.email
      ORDER BY SUM(ca.sous_total) DESC
      LIMIT 10
    `;
    const { rows } = await db.query(queryStr);
    
    const result = rows.map(r => ({
      _id: r._id,
      nom: r.nom,
      email: r.email,
      ca_vendeur: parseFloat(r.ca_vendeur),
      nb_ventes: parseInt(r.nb_ventes, 10)
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const { rows: users } = await db.query("SELECT id, uid, nom, telephone, email, ville, age, photo_profil, role, date_inscription, nb_commandes_total, ca_total, statut_abonnement, date_fin_abonnement, compte_bloque, created_at, updated_at FROM clients ORDER BY date_inscription DESC");
    res.json(users);
  } catch (error) {
    next(error);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const { rows: uRows } = await db.query("SELECT * FROM clients WHERE uid = $1 LIMIT 1", [req.params.uid]);
    const user = uRows[0];
    if (!user) return next(new AppError('Utilisateur non trouvé', 404));

    await db.query("DELETE FROM clients WHERE uid = $1", [req.params.uid]);

    if (user.role === 'vendeur') {
      await db.query("DELETE FROM produits WHERE vendeur_uid = $1", [user.uid]);
    }

    res.json({ message: 'Utilisateur supprimé avec succès' });
  } catch (error) {
    next(error);
  }
};

exports.getAllCommandes = async (req, res, next) => {
  try {
    const { rows: commandes } = await db.query("SELECT * FROM commandes ORDER BY date_commande DESC LIMIT 200");
    res.json(commandes);
  } catch (error) {
    next(error);
  }
};
