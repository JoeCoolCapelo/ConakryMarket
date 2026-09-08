const { verifyToken } = require('../config/jwt');
const db = require('../config/db');

exports.protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) return res.status(401).json({ message: 'Non autorisé' });

  try {
    const decoded = verifyToken(token);
    const { rows } = await db.query(
      'SELECT id, uid, nom, telephone, email, ville, age, photo_profil, role, date_inscription, nb_commandes_total, ca_total, statut_abonnement, date_fin_abonnement, compte_bloque FROM clients WHERE uid = $1 LIMIT 1',
      [decoded.uid]
    );
      
    const user = rows[0];
    if (!user) return res.status(401).json({ message: 'Utilisateur non trouvé' });
    
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token invalide' });
  }
};

exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès interdit pour ce rôle' });
    }
    next();
  };
};
