const db = require('../config/db');
const AppError = require('../utils/AppError');

const TARIFS = {
  mensuel: 50000,
  annuel: 500000,
};

const DELAI_ALERTE_JOURS = 7;

exports.demanderAbonnement = async (req, res, next) => {
  try {
    const { type, mode_paiement, numero_paiement, code_marchand, note } = req.body;

    if (!['mensuel', 'annuel'].includes(type)) {
      return next(new AppError('Type invalide. Choisir mensuel ou annuel.', 400));
    }
    
    const vendeur_uid = req.user.uid;
    const montant = TARIFS[type];

    const date_debut = new Date();
    const date_fin = new Date();
    if (type === 'mensuel') {
      date_fin.setMonth(date_fin.getMonth() + 1);
    } else {
      date_fin.setFullYear(date_fin.getFullYear() + 1);
    }

    const { rows: aRows } = await db.query(
      `INSERT INTO abonnements (vendeur_uid, type, montant, statut, mode_paiement, numero_paiement, code_marchand, date_debut, date_fin, note) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [vendeur_uid, type, montant, 'actif', mode_paiement, numero_paiement, code_marchand, date_debut.toISOString(), date_fin.toISOString(), note]
    );
    const abonnement = aRows[0];

    await db.query('UPDATE produits SET actif = true WHERE vendeur_uid = $1 AND actif = false', [vendeur_uid]);
    
    await db.query(
      'UPDATE clients SET statut_abonnement = $1, compte_bloque = false, date_fin_abonnement = $2 WHERE uid = $3',
      ['actif', date_fin.toISOString(), vendeur_uid]
    );

    res.status(201).json({ message: 'Paiement effectué avec succès. Abonnement activé !', abonnement });
  } catch (error) {
    next(error);
  }
};

exports.validerAbonnement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rows: aRows } = await db.query('SELECT * FROM abonnements WHERE id = $1 LIMIT 1', [id]);
    const abonnement = aRows[0];
    
    if (!abonnement) return next(new AppError('Abonnement introuvable', 404));
    if (abonnement.statut !== 'en_attente') {
      return next(new AppError('Cet abonnement n\'est pas en attente', 400));
    }

    const date_debut = new Date();
    const date_fin = new Date();
    if (abonnement.type === 'mensuel') {
      date_fin.setMonth(date_fin.getMonth() + 1);
    } else {
      date_fin.setFullYear(date_fin.getFullYear() + 1);
    }

    const { rows: updatedRows } = await db.query(
      `UPDATE abonnements SET statut = 'actif', date_debut = $1, date_fin = $2, enregistre_par = $3 WHERE id = $4 RETURNING *`,
      [date_debut.toISOString(), date_fin.toISOString(), req.user.uid, id]
    );
    const updated = updatedRows[0];

    await db.query('UPDATE produits SET actif = true WHERE vendeur_uid = $1 AND actif = false', [abonnement.vendeur_uid]);
    
    await db.query(
      'UPDATE clients SET statut_abonnement = $1, compte_bloque = false, date_fin_abonnement = $2 WHERE uid = $3',
      ['actif', date_fin.toISOString(), abonnement.vendeur_uid]
    );

    res.json({ message: 'Abonnement validé avec succès', abonnement: updated });
  } catch (error) {
    next(error);
  }
};

exports.refuserAbonnement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note } = req.body;
    
    const { rows: aRows } = await db.query('SELECT * FROM abonnements WHERE id = $1 LIMIT 1', [id]);
    const abonnement = aRows[0];
    
    if (!abonnement) return next(new AppError('Abonnement introuvable', 404));
    if (abonnement.statut !== 'en_attente') return next(new AppError('Cet abonnement n\'est pas en attente', 400));

    let queryStr = `UPDATE abonnements SET statut = 'refusé', enregistre_par = $1`;
    const values = [req.user.uid, id];
    let idx = 3;
    if (note) {
      queryStr += `, note = $${idx++}`;
      values.splice(1, 0, note);
    }
    queryStr += ` WHERE id = $2 RETURNING *`;
    
    const { rows: updatedRows } = await db.query(queryStr, values);
    const updated = updatedRows[0];

    res.json({ message: 'Abonnement refusé', abonnement: updated });
  } catch (error) {
    next(error);
  }
};

exports.enregistrerPaiement = async (req, res, next) => {
  try {
    const { vendeur_uid, type, note } = req.body;

    if (!['mensuel', 'annuel'].includes(type)) {
      return next(new AppError('Type invalide. Choisir mensuel ou annuel.', 400));
    }

    const { rows: vRows } = await db.query("SELECT uid FROM clients WHERE uid = $1 AND role = 'vendeur' LIMIT 1", [vendeur_uid]);
    const vendeur = vRows[0];
    if (!vendeur) return next(new AppError('Vendeur introuvable', 404));

    const montant = TARIFS[type];
    const date_debut = new Date();
    const date_fin = new Date();
    if (type === 'mensuel') {
      date_fin.setMonth(date_fin.getMonth() + 1);
    } else {
      date_fin.setFullYear(date_fin.getFullYear() + 1);
    }

    const { rows: aRows } = await db.query(
      `INSERT INTO abonnements (vendeur_uid, type, montant, statut, date_debut, date_fin, enregistre_par, note) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [vendeur_uid, type, montant, 'actif', date_debut.toISOString(), date_fin.toISOString(), req.user.uid, note]
    );
    const abonnement = aRows[0];

    await db.query('UPDATE produits SET actif = true WHERE vendeur_uid = $1 AND actif = false', [vendeur_uid]);

    await db.query(
      'UPDATE clients SET statut_abonnement = $1, compte_bloque = false, date_fin_abonnement = $2 WHERE uid = $3',
      ['actif', date_fin.toISOString(), vendeur_uid]
    );

    res.status(201).json({ message: 'Paiement enregistré avec succès', abonnement });
  } catch (error) {
    next(error);
  }
};

exports.getAllAbonnements = async (req, res, next) => {
  try {
    const { statut, type } = req.query;
    
    const conditions = [];
    const values = [];
    let queryIndex = 1;

    if (statut) { conditions.push(`statut = $${queryIndex++}`); values.push(statut); }
    if (type) { conditions.push(`type = $${queryIndex++}`); values.push(type); }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const { rows: abonnements } = await db.query(`SELECT * FROM abonnements ${whereClause} ORDER BY created_at DESC`, values);

    if (abonnements.length > 0) {
      const vendeurUids = [...new Set(abonnements.map(a => a.vendeur_uid))];
      const { rows: vendeurs } = await db.query('SELECT uid, nom, email, telephone, ville FROM clients WHERE uid = ANY($1)', [vendeurUids]);
      const vendeurMap = {};
      vendeurs.forEach(v => { vendeurMap[v.uid] = v; });

      const enrichis = abonnements.map(a => ({
        ...a,
        vendeur: vendeurMap[a.vendeur_uid] || null,
      }));

      res.json(enrichis);
    } else {
      res.json([]);
    }
  } catch (error) {
    next(error);
  }
};

exports.getStatsAbonnements = async (req, res, next) => {
  try {
    const totalActifsResult = await db.query("SELECT COUNT(*) FROM abonnements WHERE statut = 'actif'");
    const totalAlerteResult = await db.query("SELECT COUNT(*) FROM abonnements WHERE statut = 'alerte'");
    const totalBloquesResult = await db.query("SELECT COUNT(*) FROM abonnements WHERE statut = 'bloqué'");
    const totalExpiresResult = await db.query("SELECT COUNT(*) FROM abonnements WHERE statut = 'expiré'");
    const totalVendeursResult = await db.query("SELECT COUNT(*) FROM clients WHERE role = 'vendeur'");

    const sumMensuelResult = await db.query("SELECT SUM(montant) FROM abonnements WHERE type = 'mensuel' AND statut IN ('actif', 'alerte')");
    const sumAnnuelResult = await db.query("SELECT SUM(montant) FROM abonnements WHERE type = 'annuel' AND statut IN ('actif', 'alerte')");

    const debutMois = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const sumMoisResult = await db.query("SELECT SUM(montant) FROM abonnements WHERE date_paiement >= $1", [debutMois]);

    res.json({
      totalActifs: parseInt(totalActifsResult.rows[0].count, 10),
      totalAlerte: parseInt(totalAlerteResult.rows[0].count, 10),
      totalBloques: parseInt(totalBloquesResult.rows[0].count, 10),
      totalExpires: parseInt(totalExpiresResult.rows[0].count, 10),
      totalVendeurs: parseInt(totalVendeursResult.rows[0].count, 10),
      revenuMensuelActif: parseInt(sumMensuelResult.rows[0].sum || 0, 10),
      revenuAnnuelActif: parseInt(sumAnnuelResult.rows[0].sum || 0, 10),
      revenusMoisActuel: parseInt(sumMoisResult.rows[0].sum || 0, 10),
      tarifs: TARIFS,
    });
  } catch (error) {
    next(error);
  }
};

exports.getVendeursSansAbonnement = async (req, res, next) => {
  try {
    const { rows: abos } = await db.query("SELECT vendeur_uid FROM abonnements WHERE statut IN ('actif', 'alerte')");
    const uidsAvecAbo = [...new Set(abos.map(a => a.vendeur_uid))];

    let queryStr = "SELECT uid, nom, email, telephone, ville, date_inscription FROM clients WHERE role = 'vendeur'";
    const values = [];

    if (uidsAvecAbo.length > 0) {
      queryStr += " AND uid != ALL($1)";
      values.push(uidsAvecAbo);
    }
    
    const { rows: vendeursSans } = await db.query(queryStr, values);

    res.json(vendeursSans);
  } catch (error) {
    next(error);
  }
};

exports.bloquerVendeur = async (req, res, next) => {
  try {
    const { vendeur_uid } = req.params;
    await db.query('UPDATE produits SET actif = false WHERE vendeur_uid = $1', [vendeur_uid]);
    await db.query("UPDATE abonnements SET statut = 'bloqué' WHERE vendeur_uid = $1 AND statut IN ('actif', 'alerte', 'expiré')", [vendeur_uid]);
    await db.query("UPDATE clients SET statut_abonnement = 'bloqué' WHERE uid = $1", [vendeur_uid]);
    res.json({ message: 'Vendeur bloqué avec succès' });
  } catch (error) {
    next(error);
  }
};

exports.debloquerVendeur = async (req, res, next) => {
  try {
    const { vendeur_uid } = req.params;
    const { rows: vRows } = await db.query("SELECT uid FROM clients WHERE uid = $1 AND role = 'vendeur' LIMIT 1", [vendeur_uid]);
    const vendeur = vRows[0];
    if (!vendeur) return next(new AppError('Vendeur introuvable', 404));

    await db.query('UPDATE produits SET actif = true WHERE vendeur_uid = $1', [vendeur_uid]);
    await db.query("UPDATE clients SET statut_abonnement = 'expiré', compte_bloque = false WHERE uid = $1", [vendeur_uid]);
    
    res.json({ message: 'Vendeur débloqué avec succès. Il doit renouveler son abonnement.' });
  } catch (error) {
    next(error);
  }
};

exports.verifierAbonnements = async () => {
  try {
    const maintenant = new Date();
    const seuilAlerte = new Date();
    seuilAlerte.setDate(seuilAlerte.getDate() + DELAI_ALERTE_JOURS);

    const { rows: aAlerter } = await db.query(
      "SELECT * FROM abonnements WHERE statut = 'actif' AND date_fin <= $1 AND date_fin > $2",
      [seuilAlerte.toISOString(), maintenant.toISOString()]
    );
      
    if (aAlerter.length > 0) {
      for (const abo of aAlerter) {
        await db.query("UPDATE abonnements SET statut = 'alerte' WHERE id = $1", [abo.id]);
        await db.query("UPDATE clients SET statut_abonnement = 'alerte' WHERE uid = $1", [abo.vendeur_uid]);
        console.log(`[ABONNEMENT] Alerte envoyée au vendeur ${abo.vendeur_uid}`);
      }
    }

    const { rows: aBlocker } = await db.query(
      "SELECT * FROM abonnements WHERE statut IN ('actif', 'alerte') AND date_fin < $1",
      [maintenant.toISOString()]
    );
      
    if (aBlocker.length > 0) {
      for (const abo of aBlocker) {
        await db.query("UPDATE abonnements SET statut = 'bloqué' WHERE id = $1", [abo.id]);
        await db.query('UPDATE produits SET actif = false WHERE vendeur_uid = $1', [abo.vendeur_uid]);
        await db.query(
          "UPDATE clients SET statut_abonnement = 'bloqué', compte_bloque = true, date_fin_abonnement = $1 WHERE uid = $2",
          [abo.date_fin, abo.vendeur_uid]
        );
        console.log(`[ABONNEMENT] Vendeur ${abo.vendeur_uid} bloqué (abonnement expiré)`);
      }
    }
  } catch (error) {
    console.error('[CRON] Erreur vérification abonnements:', error);
  }
};

exports.getMonAbonnement = async (req, res, next) => {
  try {
    const { rows: abonnements } = await db.query(
      "SELECT * FROM abonnements WHERE vendeur_uid = $1 AND statut IN ('actif', 'alerte') ORDER BY date_fin DESC LIMIT 1",
      [req.user.uid]
    );
    const abonnement = abonnements[0] || null;

    const { rows: historique } = await db.query(
      'SELECT * FROM abonnements WHERE vendeur_uid = $1 ORDER BY created_at DESC LIMIT 12',
      [req.user.uid]
    );

    res.json({ abonnement, historique, tarifs: TARIFS });
  } catch (error) {
    next(error);
  }
};
