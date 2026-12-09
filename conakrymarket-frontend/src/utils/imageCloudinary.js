// Insère la transformation après /upload/ pour les URL Cloudinary ; les autres URL restent telles quelles.
export const imageOptimisee = (url, largeur = 600) => {
  if (typeof url !== 'string' || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  const [debut, fin] = url.split('/upload/');
  if (/^[^/]*f_auto/.test(fin)) return url;
  return `${debut}/upload/f_auto,q_auto,w_${largeur}/${fin}`;
};
