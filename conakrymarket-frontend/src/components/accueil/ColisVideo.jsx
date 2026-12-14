import React, { useEffect, useRef } from 'react';

// Vidéo réaliste du colis, plein écran dans la scène collée, avancée image par image au rythme du défilement
// (comme les pages produit animées) : la position du défilement (0 → 1) devient l'instant de la vidéo.
//
// La vidéo est téléchargée entière puis lue depuis une URL blob: : les sauts dans la vidéo se font alors en
// mémoire, sans requête réseau à chaque image, ce qui rend le défilement fluide (CSP : media-src blob:).
// Pour un défilement net, la vidéo doit être encodée avec une image clé à chaque image (voir docs).

// Écart sous lequel on ne redemande pas de saut (secondes) : évite des sauts inutiles au même endroit.
const ECART_MIN = 1 / 60;

/**
 * - progression : MotionValue (0 → 1) du défilement de la section ;
 * - src : adresse de la vidéo (MP4, sans son) ; poster : image affichée pendant le chargement ;
 * - surEchec : appelé si la vidéo ne peut pas être chargée ou lue (ColisAnime revient alors au dessin).
 */
export default function ColisVideo({ progression, src, poster, surEchec }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    let annule = false;
    let url = null;
    let image = 0;
    let cible = progression.get();

    const appliquer = () => {
      image = 0;
      const duree = video.duration;
      if (!duree || !Number.isFinite(duree)) return;
      // Jamais tout à fait la fin : certains navigateurs affichent une image noire sur la dernière.
      const t = Math.min(Math.max(cible, 0), 1) * Math.max(duree - 0.05, 0);
      if (Math.abs(video.currentTime - t) > ECART_MIN) video.currentTime = t;
    };
    const planifier = () => {
      if (!image) image = requestAnimationFrame(appliquer);
    };
    const echec = () => {
      if (!annule && surEchec) surEchec();
    };

    const arreter = progression.on('change', (v) => {
      cible = v;
      planifier();
    });
    video.addEventListener('loadedmetadata', planifier);
    video.addEventListener('error', echec);

    fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`vidéo ${r.status}`);
        return r.blob();
      })
      .then((b) => {
        if (annule) return;
        url = URL.createObjectURL(b);
        video.src = url;
      })
      .catch(echec);

    return () => {
      annule = true;
      arreter();
      if (image) cancelAnimationFrame(image);
      video.removeEventListener('loadedmetadata', planifier);
      video.removeEventListener('error', echec);
      video.removeAttribute('src');
      if (url) URL.revokeObjectURL(url);
    };
  }, [progression, src, surEchec]);

  return (
    <video
      ref={ref}
      data-testid="colis-video"
      poster={poster}
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
      className="absolute inset-0 w-full h-full object-cover [@media(min-aspect-ratio:1/1)]:object-contain"
    />
  );
}
