const db = require('../config/db');

const checkAbonnement = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'vendeur') {
      return next();
    }

    const { rows: vendeurRows } = await db.query('SELECT * FROM clients WHERE uid = $1 LIMIT 1', [req.user.uid]);
    const vendeur = vendeurRows[0];
    
    if (!vendeur) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }

    if (vendeur.compte_bloque) {
      return res.status(403).json({ 
        message: 'Votre compte est bloqué. Veuillez renouveler votre abonnement pour continuer à vendre.',
        code: 'COMPTE_BLOQUE',
        statut_abonnement: vendeur.statut_abonnement
      });
    }

    const { rows: abonnementRows } = await db.query(
      `SELECT * FROM abonnements 
       WHERE vendeur_uid = $1 AND statut IN ('actif', 'alerte') 
       ORDER BY date_fin DESC LIMIT 1`,
      [req.user.uid]
    );
    const abonnement = abonnementRows[0];

    if (!abonnement) {
      return res.status(403).json({ 
        message: 'Vous devez souscrire un abonnement pour publier des produits.',
        code: 'PAS_ABONNEMENT',
        tarifs: { mensuel: 50000, annuel: 500000 }
      });
    }

    if (abonnement.statut === 'alerte') {
      const joursRestants = Math.ceil((new Date(abonnement.date_fin) - new Date()) / (1000 * 60 * 60 * 24));
      req.abonnementWarning = {
        message: `Votre abonnement expire dans ${joursRestants} jour(s). Pensez à le renouveler !`,
        date_fin: abonnement.date_fin,
        jours_restants: joursRestants
      };
    }

    req.abonnement = abonnement;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = checkAbonnement;
