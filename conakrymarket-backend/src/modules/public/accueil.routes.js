const express = require('express');
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { lireReglage } = require('../reglages/reglages.service');
// Exception actée : le module public réutilise l'expression SQL du statut calculé (jamais la colonne stockée).
const { expressionStatut } = require('../admin/statutSql');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

// Monté sur /api/public : chiffres et boutiques vitrines de la page d'accueil (aucun jeton).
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

  router.get('/boutiques-vitrines', cachePublic, handler(async () => {
    const reglage = await lireReglage('boutiques_vitrines');
    const ids = (Array.isArray(reglage) ? reglage : []).filter((id) => typeof id === 'string' && UUID.test(id));
    let boutiques = [];
    if (ids.length) {
      const disponible = await conditionDisponible();
      const lignes = await prismaAdmin.$queryRaw`
        SELECT b.id, b.nom, b.slug, b.logo_url, b.banniere_url, b.couleur_principale, b.description, b.ville
        FROM boutiques b
        WHERE b.id = ANY(${ids}::uuid[]) AND ${disponible}`;
      const parId = new Map(lignes.map((l) => [l.id, l]));
      boutiques = ids.filter((id) => parId.has(id)).map((id) => {
        const { nom, slug, logo_url, banniere_url, couleur_principale, description, ville } = parId.get(id);
        return { nom, slug, logo_url, banniere_url, couleur_principale, description, ville };
      });
    }
    return { boutiques };
  }));

  return router;
}

module.exports = { creerRoutesAccueil, invaliderChiffres };
