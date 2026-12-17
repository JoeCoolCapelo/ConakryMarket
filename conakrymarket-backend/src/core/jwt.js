// Jetons d'accès (JWT HS256) : { sub: id utilisateur, role }.
const { hkdfSync } = require('crypto');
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

// Jeton temporaire de la connexion en deux étapes (admin) : 5 minutes, signé avec une clé dérivée distincte.
// verifierJeton le refuse (mauvaise signature) : il ne peut jamais servir de session.
const DUREE_JETON_2FA = '5m';
const cle2fa = () => Buffer.from(hkdfSync('sha256', config.jwtSecret, Buffer.alloc(0), 'conakrymarket-jeton-2fa', 32));

function signerJeton2fa({ sub }) {
  return jwt.sign({ but: '2fa' }, cle2fa(), { subject: String(sub), expiresIn: DUREE_JETON_2FA, algorithm: ALGORITHME });
}

// → { sub, iat } ou null si invalide, expiré ou d'un autre usage.
function verifierJeton2fa(token) {
  try {
    const payload = jwt.verify(String(token), cle2fa(), { algorithms: [ALGORITHME] });
    return payload.but === '2fa' ? { sub: payload.sub, iat: payload.iat } : null;
  } catch {
    return null;
  }
}

module.exports = { signerJeton, verifierJeton, signerJeton2fa, verifierJeton2fa };
