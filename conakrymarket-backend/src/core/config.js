// Sans NODE_ENV explicite on est en production (jamais de stack dans les réponses par défaut).
const env = process.env.NODE_ENV || 'production';

function requis(nom) {
  const valeur = process.env[nom];
  if (!valeur) throw new Error(`Variable d'environnement manquante : ${nom}`);
  return valeur;
}

const databaseUrl = requis('DATABASE_URL');
const jwtSecret = requis('JWT_SECRET');
if (env !== 'test' && jwtSecret.length < 32) {
  throw new Error("JWT_SECRET doit contenir au moins 32 caractères");
}

const config = Object.freeze({
  env,
  port: Number(process.env.PORT) || 5000,
  databaseUrl,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  // Facultatif : sans ces trois valeurs, le téléversement d'images répond 503 IMAGES_INDISPONIBLES.
  cloudinary: Object.freeze({
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  }),
  commandes: Object.freeze({
    // Délai au-delà duquel une commande jamais confirmée est annulée automatiquement.
    // Entier ≥ 1, sinon 72.
    expirationHeures: (() => {
      const n = Number(process.env.COMMANDE_EXPIRATION_HEURES);
      return Number.isInteger(n) && n >= 1 ? n : 72;
    })(),
  }),
  // Tâches planifiées (expiration des commandes) : désactivées en test ou avec TACHES_ACTIVES=false.
  tachesActives: process.env.TACHES_ACTIVES !== 'false' && env !== 'test',
  rateLimit: Object.freeze({
    loginMax: 10,
    loginWindowMs: 15 * 60 * 1000,
    registerMax: 5,
    registerWindowMs: 60 * 60 * 1000,
    commandeMax: Number(process.env.RATE_LIMIT_COMMANDE_MAX) || 30,
    commandeWindowMs: Number(process.env.RATE_LIMIT_COMMANDE_WINDOW_MS) || 900000,
    avisMax: Number(process.env.RATE_LIMIT_AVIS_MAX) || 30,
    avisWindowMs: Number(process.env.RATE_LIMIT_AVIS_WINDOW_MS) || 900000,
  }),
});

module.exports = config;
