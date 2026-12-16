import React, { useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiImage, FiX } from 'react-icons/fi';
import { televerserImage } from '../../services/marchand';
import { imageOptimisee } from '../../utils/imageCloudinary';
import { compresserImage } from '../../utils/compresserImage';

const messageErreur = (err) => {
  const code = err?.response?.data?.code;
  if (code === 'IMAGES_INDISPONIBLES') return 'Téléversement indisponible, réessayez plus tard';
  if (code === 'IMAGE_MANQUANTE') return 'Aucune image reçue.';
  return err?.response?.data?.message || "Impossible d'envoyer l'image.";
};

// Liste d'URL d'images (la première est l'image principale) ; chaque fichier choisi est téléversé aussitôt.
// `ordonnable` : flèches pour changer l'ordre (la première image reste la principale).
const TeleverseurImage = ({ images, onChange, max = 5, erreur, id = 'televerseur-image', ordonnable = false }) => {
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState('');

  const choisir = async (e) => {
    const fichiers = Array.from(e.target.files || []).slice(0, Math.max(0, max - images.length));
    e.target.value = '';
    if (fichiers.length === 0) return;
    setEnvoi(true);
    setErreurEnvoi('');
    const ajoutees = [];
    try {
      for (const fichier of fichiers) {
        const { url } = await televerserImage(await compresserImage(fichier), { silencieux: true });
        ajoutees.push(url);
      }
    } catch (err) {
      setErreurEnvoi(messageErreur(err));
    } finally {
      if (ajoutees.length) onChange([...images, ...ajoutees]);
      setEnvoi(false);
    }
  };

  const retirer = (index) => onChange(images.filter((_, i) => i !== index));
  const deplacer = (index, sens) => {
    const cible = index + sens;
    if (cible < 0 || cible >= images.length) return;
    const copie = [...images];
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
    onChange(copie);
  };
  const FLECHE = 'absolute bottom-6 bg-white/90 rounded-full p-1 text-gray-700 hover:text-primary';
  const message = erreurEnvoi || erreur;

  return (
    <div>
      <div className="flex flex-wrap gap-3 mb-3">
        {images.map((url, i) => (
          <div key={url} className="relative w-24 h-24 rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
            <img src={imageOptimisee(url, 200)} alt={`Image ${i + 1}`} className="w-full h-full object-cover" />
            {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] text-center py-0.5">Principale</span>}
            <button type="button" onClick={() => retirer(i)} aria-label={`Retirer l'image ${i + 1}`} className="absolute top-1 right-1 bg-white/90 rounded-full p-1 text-gray-600 hover:text-red-600">
              <FiX size={12} />
            </button>
            {ordonnable && i > 0 && (
              <button type="button" onClick={() => deplacer(i, -1)} aria-label={`Avancer l'image ${i + 1}`} className={`${FLECHE} left-1`}>
                <FiChevronLeft size={12} />
              </button>
            )}
            {ordonnable && i < images.length - 1 && (
              <button type="button" onClick={() => deplacer(i, 1)} aria-label={`Reculer l'image ${i + 1}`} className={`${FLECHE} right-1`}>
                <FiChevronRight size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
      {images.length < max && (
        <div className="border-2 border-dashed border-gray-300 rounded-2xl p-6 text-center hover:bg-gray-50 transition-colors">
          <input type="file" multiple accept="image/*" onChange={choisir} disabled={envoi} className="hidden" id={id} />
          <label htmlFor={id} className="cursor-pointer flex flex-col items-center">
            <FiImage size={36} className="text-gray-400 mb-3" />
            <span className="bg-white border border-gray-200 px-4 py-2 rounded-full text-sm font-bold text-gray-700 hover:text-primary hover:border-primary transition-all">
              {envoi ? 'Envoi en cours…' : 'Ajouter des images'}
            </span>
            <span className="text-xs text-gray-500 mt-2">{images.length} / {max} image(s)</span>
          </label>
        </div>
      )}
      {message && <p role="alert" className="text-sm text-red-600 mt-2">{message}</p>}
    </div>
  );
};

export default TeleverseurImage;
