// Réduit une photo dans le navigateur avant l'envoi : une photo de téléphone (3 à 5 Mo) part en quelques
// centaines de Ko, ce qui accélère l'envoi sur réseau mobile et l'affichage ensuite.
// En cas de doute (format illisible, navigateur ancien, résultat plus lourd), on garde le fichier d'origine.
export const COTE_MAX = 1600;
const SEUIL_OCTETS = 400 * 1024;

const versBlob = (canvas, type, qualite) => new Promise((r) => canvas.toBlob(r, type, qualite));

export async function compresserImage(fichier, { coteMax = COTE_MAX, qualite = 0.82 } = {}) {
  try {
    if (!fichier?.type?.startsWith('image/') || typeof createImageBitmap !== 'function') return fichier;
    const bitmap = await createImageBitmap(fichier);
    const echelle = Math.min(1, coteMax / Math.max(bitmap.width, bitmap.height));
    if (echelle === 1 && fichier.size <= SEUIL_OCTETS) { bitmap.close?.(); return fichier; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * echelle);
    canvas.height = Math.round(bitmap.height * echelle);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    // PNG/WebP peuvent avoir de la transparence (logos) : WebP la garde. Le reste part en JPEG.
    const transparent = fichier.type === 'image/png' || fichier.type === 'image/webp';
    const type = transparent ? 'image/webp' : 'image/jpeg';
    const blob = await versBlob(canvas, type, qualite);
    // Safari peut ignorer le WebP et rendre du PNG : on ne garde le résultat que s'il est accepté et plus léger.
    if (!blob || !['image/jpeg', 'image/webp'].includes(blob.type) || blob.size >= fichier.size) return fichier;
    const nom = fichier.name.replace(/\.[^.]+$/, '') + (blob.type === 'image/webp' ? '.webp' : '.jpg');
    return new File([blob], nom, { type: blob.type });
  } catch {
    return fichier;
  }
}
