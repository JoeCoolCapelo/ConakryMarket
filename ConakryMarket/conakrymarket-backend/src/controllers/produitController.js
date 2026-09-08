const db = require('../config/db');

// Normalise un produit pour le frontend : types corrects, images toujours en tableau
const normalizeProduit = (p) => {
  if (!p) return p;
  return {
    ...p,
    prix: parseFloat(p.prix) || 0,
    note_moyenne: parseFloat(p.note_moyenne) || 0,
    nombre_avis: parseInt(p.nombre_avis, 10) || 0,
    stock: parseInt(p.stock, 10) || 0,
    images: Array.isArray(p.images) ? p.images : (p.images ? [p.images] : []),
  };
};

exports.getAll = async (req, res, next) => {
  try {
    const { categorie, prix_min, prix_max, ville, vendeur_uid, search, page = 1, limit = 10, sort = '-createdAt' } = req.query;
    
    const conditions = ['actif = true'];
    const values = [];
    let queryIndex = 1;

    // Categorie peut être une liste "Électronique,Vêtements" ou un tableau
    if (categorie) {
      const cats = Array.isArray(categorie) ? categorie : categorie.split(',').map(c => c.trim()).filter(Boolean);
      if (cats.length === 1) {
        conditions.push(`categorie = $${queryIndex++}`);
        values.push(cats[0]);
      } else if (cats.length > 1) {
        conditions.push(`categorie = ANY($${queryIndex++})`);
        values.push(cats);
      }
    }
    if (prix_min) { conditions.push(`prix >= $${queryIndex++}`); values.push(Number(prix_min)); }
    if (prix_max) { conditions.push(`prix <= $${queryIndex++}`); values.push(Number(prix_max)); }
    if (ville) { conditions.push(`ville_vendeur = $${queryIndex++}`); values.push(ville); }
    if (vendeur_uid) { conditions.push(`vendeur_uid = $${queryIndex++}`); values.push(vendeur_uid); }
    if (search) { conditions.push(`nom ILIKE $${queryIndex++}`); values.push(`%${search}%`); }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const from = (Number(page) - 1) * Number(limit);

    // Gestion du tri
    const sortMap = {
      '-createdAt': 'created_at DESC',
      'createdAt': 'created_at ASC',
      '-prix': 'prix DESC',
      'prix': 'prix ASC',
      '-note_moyenne': 'note_moyenne DESC',
      'note_moyenne': 'note_moyenne ASC',
    };
    const orderBy = sortMap[sort] || 'created_at DESC';
    
    const countResult = await db.query(`SELECT COUNT(*) FROM produits ${whereClause}`, values);
    const count = parseInt(countResult.rows[0].count, 10);

    const queryValues = [...values, Number(limit), from];
    const queryLimitOffset = `LIMIT $${queryIndex++} OFFSET $${queryIndex++}`;
    
    const result = await db.query(`SELECT * FROM produits ${whereClause} ORDER BY ${orderBy} ${queryLimitOffset}`, queryValues);

    res.json({
      docs: result.rows.map(normalizeProduit),
      totalDocs: count,
      limit: Number(limit),
      page: Number(page),
      totalPages: Math.ceil(count / Number(limit)),
      hasNextPage: Number(page) * Number(limit) < count,
      hasPrevPage: Number(page) > 1
    });
  } catch (error) {
    next(error);
  }
};

exports.getOne = async (req, res, next) => {
  try {
    const { rows: pRows } = await db.query('SELECT * FROM produits WHERE pid = $1 AND actif = true LIMIT 1', [req.params.pid]);
    const produit = pRows[0];
      
    if (!produit) return res.status(404).json({ message: 'Produit non trouvé' });
    
    if (produit.vendeur_uid) {
      const { rows: vRows } = await db.query('SELECT nom, email, telephone FROM clients WHERE uid = $1 LIMIT 1', [produit.vendeur_uid]);
      if (vRows[0]) {
        produit.vendeur = vRows[0];
      }
    }
    
    const { rows: avisList } = await db.query('SELECT * FROM avis WHERE pid = $1 ORDER BY date_avis DESC', [produit.pid]);
    
    const avisWithClients = await Promise.all(avisList.map(async (avis) => {
      const { rows: cRows } = await db.query('SELECT nom FROM clients WHERE uid = $1 LIMIT 1', [avis.client_uid]);
      avis.client = cRows[0] || { nom: 'Utilisateur anonyme' };
      return avis;
    }));
    
    produit.liste_avis = avisWithClients;
    produit.nombre_avis = avisWithClients.length;
    
    res.json(normalizeProduit(produit));
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const vendeur_uid = req.user.uid;
    const pid = `P${Date.now()}`;
    const { nom, categorie, prix, stock, description, ville_vendeur, marque, modele, processeur, ram_go, stockage_go, matiere, poids_kg, unite, puissance_w, garantie_mois } = req.body;
    
    const result = await db.query(
      `INSERT INTO produits (pid, vendeur_uid, nom, categorie, prix, stock, description, ville_vendeur, marque, modele, processeur, ram_go, stockage_go, matiere, poids_kg, unite, puissance_w, garantie_mois) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) RETURNING *`,
      [pid, vendeur_uid, nom, categorie, prix, stock || 0, description, ville_vendeur, marque, modele, processeur, ram_go, stockage_go, matiere, poids_kg, unite, puissance_w, garantie_mois]
    );
    
    res.status(201).json(normalizeProduit(result.rows[0]));
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { rows: pRows } = await db.query('SELECT * FROM produits WHERE pid = $1 LIMIT 1', [req.params.pid]);
    const produit = pRows[0];
    
    if (!produit) return res.status(404).json({ message: 'Produit non trouvé' });
    if (produit.vendeur_uid !== req.user.uid && req.user.role !== 'admin') return res.status(403).json({ message: 'Non autorisé' });

    const fields = [];
    const values = [];
    let queryIndex = 1;

    for (const [key, value] of Object.entries(req.body)) {
      if (['nom', 'categorie', 'prix', 'stock', 'description', 'ville_vendeur', 'marque', 'modele', 'processeur', 'ram_go', 'stockage_go', 'matiere', 'poids_kg', 'unite', 'puissance_w', 'garantie_mois'].includes(key)) {
        fields.push(`${key} = $${queryIndex++}`);
        values.push(value);
      }
    }

    if (fields.length === 0) return res.json(produit);

    values.push(req.params.pid);
    const result = await db.query(`UPDATE produits SET ${fields.join(', ')} WHERE pid = $${queryIndex} RETURNING *`, values);
    
    res.json(normalizeProduit(result.rows[0]));
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const { rows: pRows } = await db.query('SELECT * FROM produits WHERE pid = $1 LIMIT 1', [req.params.pid]);
    const produit = pRows[0];
    
    if (!produit) return res.status(404).json({ message: 'Produit non trouvé' });
    if (produit.vendeur_uid !== req.user.uid && req.user.role !== 'admin') return res.status(403).json({ message: 'Non autorisé' });

    await db.query('UPDATE produits SET actif = false WHERE pid = $1', [req.params.pid]);
    
    res.json({ message: 'Produit supprimé' });
  } catch (error) {
    next(error);
  }
};

exports.uploadImages = async (req, res, next) => {
  try {
    const { rows: pRows } = await db.query('SELECT * FROM produits WHERE pid = $1 LIMIT 1', [req.params.pid]);
    const produit = pRows[0];
    
    if (!produit) return res.status(404).json({ message: 'Produit non trouvé' });
    if (produit.vendeur_uid !== req.user.uid && req.user.role !== 'admin') return res.status(403).json({ message: 'Non autorisé' });

    const urls = req.files.map(file => file.path);
    const newImages = [...(produit.images || []), ...urls];
    
    const result = await db.query('UPDATE produits SET images = $1 WHERE pid = $2 RETURNING *', [newImages, req.params.pid]);
    
    res.json(normalizeProduit(result.rows[0]));
  } catch (error) {
    next(error);
  }
};
