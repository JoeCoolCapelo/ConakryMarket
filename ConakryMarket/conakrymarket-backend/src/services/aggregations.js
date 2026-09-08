const db = require('../config/db');

exports.getCAParCategorie = async (vendeurId) => {
  let queryStr = `
    SELECT ca.categorie, SUM(ca.quantite) as nb_ventes, SUM(ca.sous_total) as ca_total
    FROM commande_articles ca
    INNER JOIN commandes c ON ca.commande_oid = c.oid
  `;
  const values = [];

  if (vendeurId) {
    queryStr += ` INNER JOIN produits p ON ca.pid = p.pid WHERE c.statut = 'livré' AND p.vendeur_uid = $1 GROUP BY ca.categorie`;
    values.push(vendeurId);
  } else {
    queryStr += ` WHERE c.statut = 'livré' GROUP BY ca.categorie`;
  }

  const { rows } = await db.query(queryStr, values);

  return rows.map(r => ({
    _id: r.categorie,
    ca_total: parseFloat(r.ca_total),
    nb_ventes: parseInt(r.nb_ventes, 10)
  })).sort((a, b) => b.ca_total - a.ca_total);
};

exports.getTopProduits = async (vendeurId) => {
  let queryStr = `
    SELECT ca.pid, ca.nom, SUM(ca.quantite) as nb_ventes, SUM(ca.sous_total) as ca_produit
    FROM commande_articles ca
    INNER JOIN commandes c ON ca.commande_oid = c.oid
  `;
  const values = [];

  if (vendeurId) {
    queryStr += ` INNER JOIN produits p ON ca.pid = p.pid WHERE c.statut = 'livré' AND p.vendeur_uid = $1 GROUP BY ca.pid, ca.nom`;
    values.push(vendeurId);
  } else {
    queryStr += ` WHERE c.statut = 'livré' GROUP BY ca.pid, ca.nom`;
  }
  
  queryStr += ` ORDER BY SUM(ca.sous_total) DESC LIMIT 10`;

  const { rows } = await db.query(queryStr, values);

  return rows.map(r => ({
    _id: r.nom,
    ca_produit: parseFloat(r.ca_produit),
    nb_ventes: parseInt(r.nb_ventes, 10)
  }));
};

exports.getCAParVille = async (vendeurId) => {
  let queryStr = `
    SELECT c.adresse_ville, SUM(ca.sous_total) as ca_ville, COUNT(DISTINCT c.oid) as nb_commandes
    FROM commande_articles ca
    INNER JOIN commandes c ON ca.commande_oid = c.oid
  `;
  const values = [];

  if (vendeurId) {
    queryStr += ` INNER JOIN produits p ON ca.pid = p.pid WHERE c.statut != 'annulé' AND p.vendeur_uid = $1 GROUP BY c.adresse_ville`;
    values.push(vendeurId);
  } else {
    queryStr += ` WHERE c.statut != 'annulé' GROUP BY c.adresse_ville`;
  }

  const { rows } = await db.query(queryStr, values);

  return rows.map(r => ({
    _id: r.adresse_ville || 'Inconnue',
    ca_ville: parseFloat(r.ca_ville),
    nb_commandes: parseInt(r.nb_commandes, 10)
  })).sort((a, b) => b.ca_ville - a.ca_ville);
};

exports.getEvolutionMensuelle = async (vendeurId) => {
  let queryStr = `
    SELECT EXTRACT(YEAR FROM c.date_commande) as annee, EXTRACT(MONTH FROM c.date_commande) as mois, SUM(ca.sous_total) as ca_mensuel, COUNT(DISTINCT c.oid) as nb_commandes
    FROM commande_articles ca
    INNER JOIN commandes c ON ca.commande_oid = c.oid
  `;
  const values = [];

  if (vendeurId) {
    queryStr += ` INNER JOIN produits p ON ca.pid = p.pid WHERE c.statut = 'livré' AND p.vendeur_uid = $1 GROUP BY annee, mois`;
    values.push(vendeurId);
  } else {
    queryStr += ` WHERE c.statut = 'livré' GROUP BY annee, mois`;
  }

  const { rows } = await db.query(queryStr, values);

  return rows.map(r => ({
    _id: { annee: parseInt(r.annee, 10), mois: parseInt(r.mois, 10) },
    ca_mensuel: parseFloat(r.ca_mensuel),
    nb_commandes: parseInt(r.nb_commandes, 10)
  })).sort((a, b) => {
    if (a._id.annee !== b._id.annee) return a._id.annee - b._id.annee;
    return a._id.mois - b._id.mois;
  });
};
