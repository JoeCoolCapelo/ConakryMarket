const express = require('express');
const { handler } = require('../../core/http');
const { AppError } = require('../../core/errors');
const images = require('../../core/images');
const { uploadImage } = require('../../middlewares/upload');

// Monté sur /api/marchand/images : le dossier Cloudinary dépend uniquement de req.boutique.
async function televerser(req) {
  if (!images.imagesConfigurees()) {
    throw new AppError('Le téléversement d\'images est indisponible.', 503, 'IMAGES_INDISPONIBLES');
  }
  if (!req.file) throw new AppError('Aucune image reçue.', 400, 'IMAGE_MANQUANTE');
  const { url } = await images.televerserImage(req.file.buffer, { dossier: images.dossierBoutique(req.boutique.id) });
  return { url };
}

function creerRoutesImages() {
  const router = express.Router();
  router.post('/', uploadImage, handler(televerser, 201));
  return router;
}

module.exports = { creerRoutesImages };
