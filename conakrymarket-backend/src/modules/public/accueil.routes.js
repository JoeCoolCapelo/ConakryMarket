const express = require('express');
const { Prisma } = require('@prisma/client');
const { prismaAdmin } = require('../../core/db/admin');
const { handler } = require('../../core/http');
const { AppError } = require('../../core/errors');
const { lireReglage } = require('../reglages/reglages.service');
const { REGLAGES } = require('../reglages/defaults');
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

  // Pages légales du pied de page : texte réglé par l'admin, sinon le modèle par défaut. Pas de cache navigateur.
  const PAGES_LEGALES = {
    conditions: { cle: 'texte_conditions', titre: 'Conditions générales' },
    confidentialite: { cle: 'texte_confidentialite', titre: 'Politique de confidentialité' },
  };
  router.get('/pages/:page', (req, res, next) => { res.set('Cache-Control', 'no-cache'); next(); }, handler(async (req) => {
    const page = Object.hasOwn(PAGES_LEGALES, req.params.page) ? PAGES_LEGALES[req.params.page] : null;
    if (!page) throw new AppError('Page introuvable.', 404, 'PAGE_INTROUVABLE');
    const texte = await lireReglage(page.cle);
    return { titre: page.titre, texte: texte || REGLAGES[page.cle] };
  }));

  return router;
}

module.exports = { creerRoutesAccueil, invaliderChiffres };
