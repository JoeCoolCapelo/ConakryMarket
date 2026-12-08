// Images des boutiques hébergées sur Cloudinary. Les appelants passent par l'objet module
// (images.televerserImage) pour que les tests puissent le remplacer.
const { v2: cloudinary } = require('cloudinary');
const config = require('./config');

const imagesConfigurees = () => {
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
};

const dossierBoutique = (boutiqueId) => `conakrymarket/boutiques/${boutiqueId}`;

function televerserImage(buffer, { dossier }) {
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return new Promise((resolve, reject) => {
    const flux = cloudinary.uploader.upload_stream({ folder: dossier, resource_type: 'image' }, (err, res) => {
      if (err) return reject(err);
      return resolve({ url: res.secure_url, public_id: res.public_id });
    });
    flux.end(buffer);
  });
}

// Vrai seulement pour https://res.cloudinary.com/<cloud>/image/upload/…/conakrymarket/boutiques/<id>/…
function estImageDeLaBoutique(url, boutiqueId) {
  const { cloudName } = config.cloudinary;
  if (!cloudName || typeof url !== 'string' || !boutiqueId) return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com' || u.port !== '') return false;
  if (u.username || u.password || u.search || u.hash) return false;
  // Chemin strict : aucune transformation (overlay, fetch…), ni segment encodé ou « .. »,
  // dossier exact de la boutique, un seul nom de fichier image.
  if (url.includes('%') || url.includes('..')) return false; // URL brute : pas de segment encodé ni de « .. »
  const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const motif = new RegExp(
    `^/${echapper(cloudName)}/image/upload/(?:v\\d+/)?${echapper(dossierBoutique(boutiqueId))}/[A-Za-z0-9_-]+\\.(?:jpg|jpeg|png|webp)$`
  );
  return motif.test(u.pathname);
}

module.exports = { imagesConfigurees, televerserImage, dossierBoutique, estImageDeLaBoutique };
