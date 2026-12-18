import React, { useCallback, useEffect, useRef, useState } from 'react';
import { imageOptimisee, srcsetOptimise } from '../../utils/imageCloudinary';

// Photos de l'accueil de la vitrine. Avec plusieurs photos, elles défilent toutes seules ; un doigt (ou un clic)
// posé sur la photo arrête le défilement, qui reprend quelques secondes après qu'on l'a relâché.
// Glisser à gauche ou à droite change de photo ; les points en bas permettent d'en choisir une.

export const DUREE_PHOTO_MS = 5000;
export const DELAI_REPRISE_MS = 3000;
const SEUIL_GLISSER_PX = 40;

const POSITIONS = { haut: 'object-top', centre: 'object-center', bas: 'object-bottom' };
const VOILES = {
  leger: 'from-black/55 via-black/10 to-transparent',
  moyen: 'from-black/75 via-black/30 to-black/10',
  fort: 'from-black/85 via-black/55 to-black/35',
};

const estControle = (cible) => !!cible?.closest?.('a, button');

const DiaporamaAccueil = ({ photos, cadrage = 'centre', assombrissement = 'moyen', className = '', children }) => {
  const [index, setIndex] = useState(0);
  const [tenu, setTenu] = useState(false); // doigt posé : pas de défilement
  const [enPause, setEnPause] = useState(false); // relâché depuis peu : on attend avant de reprendre
  const depart = useRef(null);
  const reprise = useRef(null);
  const nombre = photos.length;

  const aller = useCallback((n) => setIndex(((n % nombre) + nombre) % nombre), [nombre]);

  useEffect(() => {
    if (index >= nombre) setIndex(0);
  }, [index, nombre]);

  // Défilement automatique : une photo toutes les DUREE_PHOTO_MS, sauf pendant une pause.
  useEffect(() => {
    if (nombre < 2 || tenu || enPause) return undefined;
    const minuteur = setTimeout(() => aller(index + 1), DUREE_PHOTO_MS);
    return () => clearTimeout(minuteur);
  }, [index, nombre, tenu, enPause, aller]);

  useEffect(() => () => clearTimeout(reprise.current), []);

  const reprendrePlusTard = () => {
    clearTimeout(reprise.current);
    setEnPause(true);
    reprise.current = setTimeout(() => setEnPause(false), DELAI_REPRISE_MS);
  };

  const poser = (e) => {
    if (nombre < 2 || estControle(e.target)) return;
    clearTimeout(reprise.current);
    depart.current = e.clientX;
    setTenu(true);
  };

  const relacher = (e) => {
    if (depart.current === null) return;
    const ecart = e.clientX - depart.current;
    depart.current = null;
    setTenu(false);
    if (Math.abs(ecart) >= SEUIL_GLISSER_PX) aller(index + (ecart < 0 ? 1 : -1));
    reprendrePlusTard();
  };

  const choisir = (i) => {
    aller(i);
    reprendrePlusTard();
  };

  return (
    <section
      className={`relative overflow-hidden bg-boutique text-white select-none ${className}`}
      onPointerDown={poser}
      onPointerUp={relacher}
      onPointerCancel={relacher}
      onPointerLeave={relacher}
      data-en-pause={tenu || enPause ? 'oui' : 'non'}
      style={{ touchAction: 'pan-y' }}
    >
      {photos.map((url, i) => (
        <div
          key={url}
          className={`absolute inset-0 transition-opacity duration-1000 motion-reduce:transition-none ${i === index ? 'opacity-100' : 'opacity-0'}`}
        >
          {/* Écran large tenu en largeur (ordinateur, tablette couchée) : la photo est montrée en entier (contain)
              sur un fond flou fait de la même photo, au lieu d'être rognée. Écran en hauteur : elle remplit le cadre. */}
          <div
            aria-hidden="true"
            data-testid="fond-flou"
            className="hidden ecran-large:block absolute inset-0 bg-cover bg-center blur-2xl scale-110 opacity-80"
            style={{ backgroundImage: `url("${imageOptimisee(url, 400)}")` }}
          />
          <img
            src={imageOptimisee(url, 1600)}
            srcSet={srcsetOptimise(url, [640, 960, 1280, 1600, 2000])}
            sizes="100vw"
            decoding="async"
            alt=""
            aria-hidden={i !== index}
            draggable={false}
            loading={i === 0 ? 'eager' : 'lazy'}
            fetchpriority={i === 0 ? 'high' : undefined}
            className={`absolute inset-0 h-full w-full object-cover ecran-large:object-contain ${POSITIONS[cadrage] || POSITIONS.centre}`}
          />
        </div>
      ))}
      <div className={`absolute inset-0 bg-gradient-to-t ${VOILES[assombrissement] || VOILES.moyen}`} aria-hidden="true" />
      {children}
      {nombre > 1 && (
        <div className="absolute bottom-4 inset-x-0 flex justify-center gap-2">
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => choisir(i)}
              aria-label={`Photo ${i + 1} sur ${nombre}`}
              aria-current={i === index ? 'true' : undefined}
              className="p-1.5"
            >
              <span className={`block h-2 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-2 bg-white/50'}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export default DiaporamaAccueil;
