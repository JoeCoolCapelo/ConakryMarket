const path = require('path');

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

// Brevo (envoi des emails) : facultatif ; sans clé, les emails sont écrits dans les logs.
const brevoApiKey = process.env.BREVO_API_KEY || '';
const brevoExpediteurEmail = process.env.BREVO_EXPEDITEUR_EMAIL || '';
if (brevoApiKey && !brevoExpediteurEmail) {
  throw new Error('BREVO_EXPEDITEUR_EMAIL est obligatoire quand BREVO_API_KEY est défini');
}

// WhatsApp de l'admin par CallMeBot (alertes de sécurité) : facultatif, les deux valeurs ou aucune.
const callmebotTelephone = (process.env.CALLMEBOT_TELEPHONE || '').trim();
const callmebotApiKey = (process.env.CALLMEBOT_APIKEY || '').trim();
if (Boolean(callmebotTelephone) !== Boolean(callmebotApiKey)) {
  throw new Error('CALLMEBOT_TELEPHONE et CALLMEBOT_APIKEY vont ensemble : définissez les deux, ou aucun');
}

// Base des liens des emails : obligatoire en production (sinon les liens pointeraient vers localhost).
const frontendBrut = process.env.FRONTEND_URL || '';
if (env === 'production' && !/^https?:\/\/\S+$/.test(frontendBrut)) {
  throw new Error('FRONTEND_URL est obligatoire en production et doit commencer par http:// ou https://');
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
  // Base des liens des emails, sans / final.
  frontendUrl: (frontendBrut || 'http://localhost:5173').replace(/\/+$/, ''),
  // Frontend construit (Vite), servi par le backend s'il contient index.html.
  frontendDist: process.env.FRONTEND_DIST || path.resolve(__dirname, '../../../conakrymarket-frontend/dist'),
  brevo: Object.freeze({
    apiKey: brevoApiKey,
    expediteurEmail: brevoExpediteurEmail,
    expediteurNom: process.env.BREVO_EXPEDITEUR_NOM || 'ConakryMarket',
  }),
  callmebot: Object.freeze({ telephone: callmebotTelephone, apiKey: callmebotApiKey }),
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
  // Tâches planifiées (dont l'envoi des emails) : désactivées en test ou avec TACHES_ACTIVES=false.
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
    vitrineMax: Number(process.env.RATE_LIMIT_VITRINE_MAX) || 300,
    vitrineWindowMs: Number(process.env.RATE_LIMIT_VITRINE_WINDOW_MS) || 60000,
  }),
});

module.exports = config;
