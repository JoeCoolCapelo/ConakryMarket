const express = require('express');
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { lireReglage } = require('../reglages/reglages.service');
// Exception actée : le module public réutilise l'expression SQL du statut calculé (jamais la colonne stockée).
const { expressionStatut } = require('../admin/statutSql');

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

// Monté sur /api/public : chiffres de l'accueil et contact de la plateforme (aucun jeton). Aucune liste de boutiques n'est publique :
// un acheteur arrive par le lien d'une boutique, seul l'admin voit toutes les boutiques.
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

  // Contact de la plateforme (pied de page), réglé par l'admin ; '' quand non renseigné. Pas de cache navigateur :
  // une modification de l'admin doit apparaître aussitôt (le serveur garde déjà les réglages 60 s, vidés à l'écriture).
  router.get('/contact', (req, res, next) => { res.set('Cache-Control', 'no-cache'); next(); }, handler(async () => {
    const [adresse, telephone, email] = await Promise.all(
      ['contact_adresse', 'contact_telephone', 'contact_email'].map((cle) => lireReglage(cle)),
    );
    return { adresse: adresse || '', telephone: telephone || '', email: email || '' };
  }));

  return router;
}

module.exports = { creerRoutesAccueil, invaliderChiffres };
