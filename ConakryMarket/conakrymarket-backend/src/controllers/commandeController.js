const db = require('../config/db');
const { calculerMontantTotal } = require('../utils/calculs');

exports.create = async (req, res, next) => {
  try {
    const { articles, mode_paiement, adresse_livraison } = req.body;
    let montant_total = 0;
    
    const enrichedArticles = [];

    for (let item of articles) {
      const { rows } = await db.query('SELECT * FROM produits WHERE pid = $1 LIMIT 1', [item.pid]);
      const produit = rows[0];
      
      if (!produit || produit.stock < item.quantite) {
        return res.status(400).json({ message: `Stock insuffisant pour ${produit ? produit.nom : item.pid}` });
      }
      
      item.prix_unit = produit.prix;
      item.sous_total = produit.prix * item.quantite;
      item.nom = produit.nom;
      item.categorie = produit.categorie;
      
      await db.query('UPDATE produits SET stock = $1 WHERE pid = $2', [produit.stock - item.quantite, item.pid]);
      
      enrichedArticles.push(item);
    }
    
    montant_total = calculerMontantTotal(enrichedArticles);
    const oid = `O${Date.now()}`;

    const { rows: commandeRows } = await db.query(
      `INSERT INTO commandes (oid, client_uid, montant_total, mode_paiement, adresse_ville, adresse_quartier, adresse_details) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [oid, req.user.uid, montant_total, mode_paiement, adresse_livraison?.ville, adresse_livraison?.quartier, adresse_livraison?.details]
    );
    const commande = commandeRows[0];

    for (const a of enrichedArticles) {
      await db.query(
        `INSERT INTO commande_articles (commande_oid, pid, nom, categorie, quantite, prix_unit, sous_total) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [oid, a.pid, a.nom, a.categorie, a.quantite, a.prix_unit, a.sous_total]
      );
    }
    
    commande.articles = enrichedArticles;
    res.status(201).json(commande);
  } catch (error) {
    next(error);
  }
};

exports.getMesCommandes = async (req, res, next) => {
  try {
    const { rows: commandes } = await db.query('SELECT * FROM commandes WHERE client_uid = $1 ORDER BY date_commande DESC', [req.user.uid]);
    
    for (let commande of commandes) {
      const { rows: articles } = await db.query('SELECT * FROM commande_articles WHERE commande_oid = $1', [commande.oid]);
      commande.articles = articles;
    }
      
    res.json(commandes);
  } catch (error) {
    next(error);
  }
};

exports.getVendeurCommandes = async (req, res, next) => {
  try {
    const { rows: mesProduits } = await db.query('SELECT pid FROM produits WHERE vendeur_uid = $1', [req.user.uid]);
    const mesPids = mesProduits.map(p => p.pid);

    if (mesPids.length === 0) return res.json([]);

    const { rows: commandeArticles } = await db.query('SELECT commande_oid FROM commande_articles WHERE pid = ANY($1)', [mesPids]);
    const oids = [...new Set(commandeArticles.map(a => a.commande_oid))];

    if (oids.length === 0) return res.json([]);

    const { rows: commandes } = await db.query('SELECT * FROM commandes WHERE oid = ANY($1) ORDER BY date_commande DESC', [oids]);
    
    for (let commande of commandes) {
      const { rows: articles } = await db.query('SELECT * FROM commande_articles WHERE commande_oid = $1', [commande.oid]);
      commande.articles = articles;
    }

    res.json(commandes);
  } catch (error) {
    next(error);
  }
};

exports.getOne = async (req, res, next) => {
  try {
    const { rows: cRows } = await db.query('SELECT * FROM commandes WHERE oid = $1 LIMIT 1', [req.params.oid]);
    const commande = cRows[0];
      
    if (!commande) return res.status(404).json({ message: 'Commande non trouvée' });
    
    const { rows: articles } = await db.query('SELECT * FROM commande_articles WHERE commande_oid = $1', [commande.oid]);
    commande.articles = articles;
    
    let isAuthorized = false;
    
    if (commande.client_uid === req.user.uid) {
      isAuthorized = true;
    } else if (req.user.role === 'vendeur') {
      const { rows: mesProduits } = await db.query('SELECT pid FROM produits WHERE vendeur_uid = $1', [req.user.uid]);
      const mesPids = mesProduits.map(p => p.pid);
      
      const containsMyProduct = commande.articles.some(article => mesPids.includes(article.pid));
      if (containsMyProduct) {
        isAuthorized = true;
      }
    } else if (req.user.role === 'admin') {
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Accès non autorisé à cette commande' });
    }
    
    if (commande.articles && commande.articles.length > 0) {
      const articlesWithPhotos = await Promise.all(commande.articles.map(async (article) => {
        const { rows: pRows } = await db.query('SELECT images FROM produits WHERE pid = $1 LIMIT 1', [article.pid]);
        const produit = pRows[0];
        return {
          ...article,
          image: (produit && produit.images && produit.images.length > 0) ? produit.images[0] : null
        };
      }));
      commande.articles = articlesWithPhotos;
    }

    commande.adresse_livraison = {
      ville: commande.adresse_ville,
      quartier: commande.adresse_quartier,
      details: commande.adresse_details
    };

    res.json(commande);
  } catch (error) {
    next(error);
  }
};

exports.updateStatut = async (req, res, next) => {
  try {
    const { rows: cRows } = await db.query('SELECT * FROM commandes WHERE oid = $1 LIMIT 1', [req.params.oid]);
    const commande = cRows[0];
    
    if (!commande) return res.status(404).json({ message: 'Commande non trouvée' });

    const { rows: articles } = await db.query('SELECT * FROM commande_articles WHERE commande_oid = $1', [commande.oid]);
    commande.articles = articles;

    let isAuthorized = false;
    if (req.user.role === 'admin') {
      isAuthorized = true;
    } else if (req.user.role === 'vendeur') {
      const { rows: mesProduits } = await db.query('SELECT pid FROM produits WHERE vendeur_uid = $1', [req.user.uid]);
      const mesPids = mesProduits.map(p => p.pid);
      const containsMyProduct = commande.articles.some(article => mesPids.includes(article.pid));
      if (containsMyProduct) isAuthorized = true;
    }

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Non autorisé' });
    }

    const { rows: updatedRows } = await db.query('UPDATE commandes SET statut = $1 WHERE oid = $2 RETURNING *', [req.body.statut, req.params.oid]);
    const updated = updatedRows[0];
    
    const { rows: updatedArticles } = await db.query('SELECT * FROM commande_articles WHERE commande_oid = $1', [updated.oid]);
    updated.articles = updatedArticles;
    
    res.json(updated);
  } catch (error) {
    next(error);
  }
};
