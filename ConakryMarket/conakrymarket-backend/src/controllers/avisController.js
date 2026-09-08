const db = require('../config/db');

exports.create = async (req, res, next) => {
  try {
    const { pid, note, commentaire } = req.body;
    
    const { rows: pRows } = await db.query('SELECT pid FROM produits WHERE pid = $1 LIMIT 1', [pid]);
    const produit = pRows[0];
    
    if (!produit) {
      return res.status(404).json({ message: 'Produit non trouvé' });
    }
    
    const realPid = produit.pid;

    const { rows: aRows } = await db.query(
      'INSERT INTO avis (pid, client_uid, note, commentaire) VALUES ($1, $2, $3, $4) RETURNING *',
      [realPid, req.user.uid, note, commentaire]
    );
    const avis = aRows[0];

    const { rows: allAvis } = await db.query('SELECT note FROM avis WHERE pid = $1', [realPid]);
    const avg = allAvis.length > 0 ? allAvis.reduce((acc, curr) => acc + curr.note, 0) / allAvis.length : 0;
    
    await db.query('UPDATE produits SET note_moyenne = $1, nombre_avis = $2 WHERE pid = $3', [avg, allAvis.length, realPid]);

    res.status(201).json(avis);
  } catch (error) {
    next(error);
  }
};

exports.getByProduit = async (req, res, next) => {
  try {
    const { rows: avis } = await db.query('SELECT * FROM avis WHERE pid = $1 ORDER BY date_avis DESC', [req.params.pid]);
    res.json(avis);
  } catch (error) {
    next(error);
  }
};

exports.incrementUtile = async (req, res, next) => {
  try {
    const { rows: currentRows } = await db.query('SELECT utile FROM avis WHERE id = $1 LIMIT 1', [req.params.id]);
    const currentAvis = currentRows[0];
    if (!currentAvis) return res.status(404).json({ message: 'Avis non trouvé' });

    const { rows: aRows } = await db.query('UPDATE avis SET utile = $1 WHERE id = $2 RETURNING *', [(currentAvis.utile || 0) + 1, req.params.id]);
    
    res.json(aRows[0]);
  } catch (error) {
    next(error);
  }
};
