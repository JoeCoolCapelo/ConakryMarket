// Sert le frontend construit (Vite) : fichiers statiques, repli SPA et Open Graph des boutiques.
const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('../core/config');
const { injecterOpenGraph } = require('./openGraph');
const { creerLimiteurLectureVitrine } = require('../middlewares/rateLimit');
const { apercuBoutique } = require('../modules/public/apercuBoutique.service');

const UN_AN_S = 365 * 24 * 60 * 60;

function monterFrontend(app, { dossier }) {
  const fichierIndex = path.join(dossier, 'index.html');
  if (!fs.existsSync(fichierIndex)) return;
  const indexHtml = fs.readFileSync(fichierIndex, 'utf8');

  const absolue = (valeur) => (/^https?:\/\//i.test(valeur) ? valeur : `${config.frontendUrl}${valeur.startsWith('/') ? '' : '/'}${valeur}`);

  // Balises neutres de la plateforme : celles de index.html, avec URL et image absolues.
  const neutre = (req) => injecterOpenGraph(indexHtml, {
    titre: lireMeta(indexHtml, 'og:title') || 'ConakryMarket',
    description: lireMeta(indexHtml, 'og:description') || '',
    image: absolue(lireMeta(indexHtml, 'og:image') || '/logo.jpg'),
    url: `${config.frontendUrl}${req.path}`,
  });

  app.use(express.static(dossier, {
    index: false,
    setHeaders: (res, fichier) => {
      if (path.relative(dossier, fichier).split(path.sep)[0] === 'assets') {
        res.setHeader('Cache-Control', `public, max-age=${UN_AN_S}, immutable`);
      } else if (['sw.js', 'manifest.webmanifest'].includes(path.basename(fichier))) {
        // Application installable : le téléphone revérifie toujours le service worker et la fiche de l'appli.
        res.setHeader('Cache-Control', 'no-cache');
      }
      if (path.extname(fichier) === '.webmanifest') res.setHeader('Content-Type', 'application/manifest+json');
    },
  }));

  // Chaque page de boutique coûte deux lectures en base : même limite par IP que les lectures de la vitrine
  // (compteur propre à cette app). Les fichiers statiques et les autres routes ne sont pas comptés.
  app.get(/^\/b\/[^/]+/, creerLimiteurLectureVitrine());

  app.get(/^\/(?!api(\/|$))/, async (req, res, next) => {
    // Un point dans le chemin : fichier attendu (asset, favicon), pas une route de l'application.
    if (req.path.includes('.')) return res.status(404).type('text').send('Introuvable');
    try {
      let html = null;
      const m = /^\/b\/([^/]+)/.exec(req.path);
      if (m) {
        let slug = m[1];
        try { slug = decodeURIComponent(slug); } catch { slug = ''; }
        const apercu = slug ? await apercuBoutique(slug) : null;
        if (apercu) {
          html = injecterOpenGraph(indexHtml, {
            titre: apercu.nom,
            description: apercu.description,
            // Sans logo ni bannière : image de la plateforme.
            image: absolue(apercu.image || '/logo.jpg'),
            url: `${config.frontendUrl}${req.path}`,
          });
        }
      }
      res.set('Cache-Control', 'no-cache').type('html').send(html ?? neutre(req));
    } catch (err) {
      next(err);
    }
  });
}

// Valeur du content d'une balise meta property=... dans le html d'origine (déjà échappée dans le fichier).
function lireMeta(html, propriete) {
  const m = new RegExp(`<meta[^>]*property="${propriete}"[^>]*content="([^"]*)"`).exec(html);
  return m ? desechapper(m[1]) : '';
}
const desechapper = (v) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

module.exports = { monterFrontend };
