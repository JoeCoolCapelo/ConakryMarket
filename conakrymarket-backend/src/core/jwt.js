// Jetons d'accès (JWT HS256) : { sub: id utilisateur, role }.
const jwt = require('jsonwebtoken');
const config = require('./config');

const ALGORITHME = 'HS256';

function signerJeton({ sub, role }) {
  return jwt.sign({ role }, config.jwtSecret, {
    subject: String(sub),
    expiresIn: config.jwtExpiresIn,
    algorithm: ALGORITHME,
  });
}

// Lève une erreur (jsonwebtoken) si le jeton est invalide, expiré ou mal signé.
function verifierJeton(token) {
  const payload = jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHME] });
  return { sub: payload.sub, role: payload.role, iat: payload.iat };
}

module.exports = { signerJeton, verifierJeton };
