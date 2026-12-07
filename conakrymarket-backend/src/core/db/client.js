// Instance unique de PrismaClient (connexion propriétaire, hors RLS).
// NE PAS importer hors de src/core/db/ : utiliser withBoutique (tenant.js)
// ou, pour les zones autorisées, prismaAdmin (admin.js). Vérifié par tests/db/imports.test.js.
const { PrismaClient } = require('@prisma/client');
const config = require('../config');

const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });

module.exports = { prisma };
