// Accès « plateforme » non soumis à la RLS. Importable uniquement depuis les zones
// listées dans les Global Constraints (vérifié par tests/db/imports.test.js).
const { prisma } = require('./client');

module.exports = { prismaAdmin: prisma };
