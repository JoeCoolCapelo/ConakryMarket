const aggregations = require('../services/aggregations');
const db = require('../config/db');

exports.getCACategories = async (req, res, next) => {
  try {
    const data = await aggregations.getCAParCategorie(req.user.uid);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getTopVendeurs = async (req, res, next) => {
  try {
    const data = await aggregations.getTopProduits(req.user.uid);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getCAVilles = async (req, res, next) => {
  try {
    const data = await aggregations.getCAParVille(req.user.uid);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getEvolutionMensuelle = async (req, res, next) => {
  try {
    const data = await aggregations.getEvolutionMensuelle(req.user.uid);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getStockCritique = async (req, res, next) => {
  try {
    const { seuil = 10 } = req.query;
    
    let queryStr = `SELECT * FROM produits WHERE stock < $1 AND actif = true`;
    const values = [Number(seuil)];

    if (req.user && req.user.role === 'vendeur') {
      queryStr += ` AND vendeur_uid = $2`;
      values.push(req.user.uid);
    }

    const { rows: produits } = await db.query(queryStr, values);
    
    res.json(produits);
  } catch (error) {
    next(error);
  }
};
