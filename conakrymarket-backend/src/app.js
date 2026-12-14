const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./core/config');
const { errorHandler } = require('./middlewares/errorHandler');
const { AppError } = require('./core/errors');
const healthRoutes = require('./modules/public/health.routes');
const { creerRoutesAuth } = require('./modules/auth/auth.routes');
const { creerRoutesFormules } = require('./modules/public/formules.routes');
const { creerRoutesAccueil } = require('./modules/public/accueil.routes');
const { creerRoutesVitrine } = require('./modules/vitrine/vitrine.routes');
const { creerRoutesMarchand } = require('./modules/marchand/marchand.routes');
const { creerRoutesAdmin } = require('./modules/admin/admin.routes');
const { monterFrontend } = require('./web/frontend');

// extraRoutes : option réservée aux tests, reçoit un express.Router() monté sur / avant le 404.
function createApp({ extraRoutes } = {}) {
  const app = express();
  app.set('trust proxy', 1); // Render
  app.set('json replacer', (k, v) =>
    typeof v === 'bigint' ? (Number.isSafeInteger(Number(v)) ? Number(v) : v.toString()) : v
  );

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'img-src': ["'self'", 'data:', 'https://res.cloudinary.com', 'https://images.unsplash.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'script-src': ["'self'"],
        'connect-src': ["'self'"],
        // Vidéo du colis de l'accueil : chargée entière puis lue depuis une URL blob: (défilement fluide).
        'media-src': ["'self'", 'blob:'],
        'frame-ancestors': ["'none'"],
      },
    },
  }));
  app.use(cors({
  origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
  exposedHeaders: ['X-Abonnement-Alerte'],
}));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', healthRoutes);
  app.use('/api/public', creerRoutesFormules());
  app.use('/api/public', creerRoutesAccueil());
  app.use('/api/auth', creerRoutesAuth()); // limiteurs instanciés par app
  app.use('/api/vitrine', creerRoutesVitrine());
  app.use('/api/marchand', creerRoutesMarchand());
  app.use('/api/admin', creerRoutesAdmin());

  if (extraRoutes) {
    const router = express.Router();
    extraRoutes(router);
    app.use('/', router);
  }

  monterFrontend(app, { dossier: config.frontendDist });

  app.use((req, res, next) => next(new AppError('Route introuvable.', 404, 'ROUTE_INTROUVABLE')));
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
