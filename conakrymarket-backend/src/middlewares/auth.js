// protect : Bearer obligatoire, utilisateur rechargé en base à chaque requête (spec §7.5).
// authorize(...roles) : à placer après protect.
const { AppError } = require('../core/errors');
const { verifierJeton } = require('../core/jwt');
const { trouverUtilisateurActif } = require('../modules/auth/auth.service');

const nonAuthentifie = () => new AppError('Authentification requise.', 401, 'NON_AUTHENTIFIE');

async function protect(req, res, next) {
  try {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) return next(nonAuthentifie());

    let payload;
    try {
      payload = verifierJeton(token);
    } catch {
      return next(nonAuthentifie());
    }

    const user = await trouverUtilisateurActif(payload.sub, payload.iat);
    if (!user) return next(nonAuthentifie());
    req.user = user; // { id, nom, email, telephone, role } — rôle lu en base, pas dans le jeton
    return next();
  } catch (err) {
    return next(err);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(nonAuthentifie());
    if (!roles.includes(req.user.role)) return next(new AppError('Accès interdit.', 403, 'ACCES_INTERDIT'));
    return next();
  };
}

module.exports = { protect, authorize };
