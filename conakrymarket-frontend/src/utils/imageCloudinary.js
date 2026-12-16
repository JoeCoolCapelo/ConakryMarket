// Adapte l'URL d'une image à la largeur affichée : le navigateur télécharge une version légère au format moderne
// (WebP/AVIF) au lieu de l'original. Cloudinary (photos des marchands) et Unsplash (boutiques de démonstration)
// savent le faire ; les autres URL restent telles quelles.
const estCloudinary = (url) => url.includes('res.cloudinary.com') && url.includes('/upload/');
const estUnsplash = (url) => url.startsWith('https://images.unsplash.com/');

export const imageOptimisee = (url, largeur = 600) => {
  if (typeof url !== 'string') return url;
  if (estCloudinary(url)) {
    const [debut, fin] = url.split('/upload/');
    if (/^[^/]*f_auto/.test(fin)) return url;
    return `${debut}/upload/f_auto,q_auto,w_${largeur}/${fin}`;
  }
  if (estUnsplash(url)) {
    try {
      const u = new URL(url);
      u.searchParams.set('w', String(largeur));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('q', '75');
      return u.toString();
    } catch {
      return url;
    }
  }
  return url;
};

// srcset : le navigateur choisit la plus petite largeur suffisante pour l'écran (un téléphone ne charge pas
// la version ordinateur). Images qu'on ne sait pas redimensionner : undefined (l'URL d'origine suffit).
export const srcsetOptimise = (url, largeurs) => {
  if (typeof url !== 'string') return undefined;
  if (estCloudinary(url) && /\/upload\/[^/]*f_auto/.test(url)) return undefined;
  if (!estCloudinary(url) && !estUnsplash(url)) return undefined;
  return largeurs.map((l) => `${imageOptimisee(url, l)} ${l}w`).join(', ');
};
