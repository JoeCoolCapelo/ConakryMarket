const express = require('express');
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { z } = require('zod');
const { lireReglage } = require('../reglages/reglages.service');
const { validate } = require('../../middlewares/validate');
const { creerLimiteurLectureVitrine } = require('../../middlewares/rateLimit');
const { pagination } = require('../../core/validation');
// Exception actée : le module public réutilise l'expression SQL du statut calculé (jamais la colonne stockée).
const { expressionStatut } = require('../admin/statutSql');

// Accueil : les premières boutiques arrivées ; les autres sont sur la page « Toutes les boutiques ».
const NB_BOUTIQUES_ACCUEIL = 3;

const listeBoutiquesQuery = z
  .object({ q: z.string().trim().min(1).max(100).optional(), ...pagination(24, 48) })
  .strict();

// Champs publics d'une carte de boutique (jamais d'identifiant interne).
const CHAMPS_CARTE = Prisma.sql`b.nom, b.slug, b.logo_url, b.banniere_url, b.couleur_principale, b.description, b.ville`;
const echapperLike = (texte) => texte.replace(/[\\%_]/g, (c) => `\\${c}`);

// Boutique disponible : non bloquée par l'admin et statut calculé autre que suspendue.
async function conditionDisponible() {
  const seuil = Number((await lireReglage('seuil_alerte_jours')) ?? 7);
  return Prisma.sql`b.bloquee_par_admin = false AND ${expressionStatut(new Date(), seuil)} <> 'suspendue'`;
}

// Chiffres de l'accueil : gardés 60 s dans le processus (la page d'accueil est publique et très lue).
const CHIFFRES_TTL_MS = 60_000;
let chiffresMemo = null;
function invaliderChiffres() {
  chiffresMemo = null;
}

function cachePublic(req, res, next) {
  res.set('Cache-Control', 'public, max-age=300');
  next();
}

// Monté sur /api/public : chiffres, boutiques de l'accueil et liste de toutes les boutiques (aucun jeton).
function creerRoutesAccueil() {
  const router = express.Router();

  router.get('/chiffres', cachePublic, handler(async () => {
    if (chiffresMemo && chiffresMemo.expire > Date.now()) return chiffresMemo.valeur;
    const disponible = await conditionDisponible();
    const [{ boutiques, produits }] = await prismaAdmin.$queryRaw`
      SELECT count(DISTINCT b.id) AS boutiques, count(p.id) AS produits
      FROM boutiques b
      LEFT JOIN produits p ON p.boutique_id = b.id AND p.actif = true
      WHERE ${disponible}`;
    const [{ commandes }] = await prismaAdmin.$queryRaw`
      SELECT count(*) AS commandes FROM commandes WHERE statut <> 'annulee'`;
    const valeur = { boutiques: Number(boutiques), produits: Number(produits), commandes: Number(commandes) };
    chiffresMemo = { valeur, expire: Date.now() + CHIFFRES_TTL_MS };
    return valeur;
  }));

  // Les NB_BOUTIQUES_ACCUEIL premières boutiques disponibles (par date d'inscription) et le nombre total.
  router.get('/boutiques-vitrines', cachePublic, handler(async () => {
    const disponible = await conditionDisponible();
    const [boutiques, [{ total }]] = await Promise.all([
      prismaAdmin.$queryRaw`
        SELECT ${CHAMPS_CARTE} FROM boutiques b WHERE ${disponible}
        ORDER BY b.cree_le ASC, b.id ASC LIMIT ${NB_BOUTIQUES_ACCUEIL}`,
      prismaAdmin.$queryRaw`SELECT count(*) AS total FROM boutiques b WHERE ${disponible}`,
    ]);
    return { boutiques, total: Number(total) };
  }));

  // Toutes les boutiques disponibles, dans l'ordre d'arrivée ; recherche facultative par nom ou ville.
  const limiteLecture = creerLimiteurLectureVitrine();
  router.get('/boutiques', limiteLecture, cachePublic, validate({ query: listeBoutiquesQuery }), handler(async (req) => {
    const { q, page, par_page: parPage } = req.query;
    const disponible = await conditionDisponible();
    const filtre = q
      ? Prisma.sql`AND (b.nom ILIKE ${`%${echapperLike(q)}%`} OR b.ville ILIKE ${`%${echapperLike(q)}%`})`
      : Prisma.empty;
    const [boutiques, [{ total }]] = await Promise.all([
      prismaAdmin.$queryRaw`
        SELECT ${CHAMPS_CARTE} FROM boutiques b WHERE ${disponible} ${filtre}
        ORDER BY b.cree_le ASC, b.id ASC LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`,
      prismaAdmin.$queryRaw`SELECT count(*) AS total FROM boutiques b WHERE ${disponible} ${filtre}`,
    ]);
    return { boutiques, total: Number(total), page, par_page: parPage };
  }));

  return router;
}

module.exports = { creerRoutesAccueil, invaliderChiffres };
