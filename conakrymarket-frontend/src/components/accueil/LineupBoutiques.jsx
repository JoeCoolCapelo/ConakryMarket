import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { FiArrowRight, FiMapPin } from 'react-icons/fi';
import { imageOptimisee } from '../../utils/imageCloudinary';
import useMouvementReduit from '../../hooks/useMouvementReduit';

// « Lineup » de la vidéo de référence : très grand titre qui glisse depuis la droite au défilement, puis la
// carte de la boutique d'où vient le visiteur. Aucune liste publique : un acheteur arrive par le lien d'une
// boutique, et l'accueil ne rappelle que celle-là.

function CarteBoutique({ b }) {
  return (
    <Link
      to={`/b/${b.slug}`}
      className="group flex flex-col h-full bg-white rounded-2xl overflow-hidden ring-1 ring-nuit/10 hover:ring-nuit/30 transition-shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-nuit" style={{ backgroundColor: b.couleur_principale || undefined }}>
        {b.banniere_url && (
          <img
            src={imageOptimisee(b.banniere_url, 700)}
            alt=""
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        )}
        {b.logo_url && (
          <img
            src={imageOptimisee(b.logo_url, 160)}
            alt=""
            loading="lazy"
            className="absolute left-4 bottom-4 w-12 h-12 rounded-xl object-cover ring-4 ring-white bg-white"
          />
        )}
      </div>
      <div className="flex flex-col flex-1 items-center text-center p-5">
        <h3 className="font-affiche text-3xl leading-none text-nuit">{b.nom}</h3>
        {b.ville && (
          <p className="mt-2 text-xs font-bold text-nuit/60 flex items-center justify-center gap-1">
            <FiMapPin size={12} aria-hidden="true" /> {b.ville}
          </p>
        )}
        {b.description && <p className="mt-3 text-sm text-nuit/75 line-clamp-2">{b.description}</p>}
        {/* L'espacement est porté par un conteneur : un padding sur la pastille décentrait son texte. */}
        <div className="mt-auto pt-5">
          <span className="inline-flex items-center justify-center gap-2 rounded-full bg-nuit text-white px-5 py-2.5 text-sm font-bold leading-none group-hover:bg-primary transition-colors">
            Visiter la boutique <FiArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function LineupBoutiques({ boutique }) {
  const ref = useRef(null);
  const reduit = useMouvementReduit();
  // Le titre arrive de la droite pendant que la section entre dans l'écran, et se pose quand elle atteint le haut.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start start'] });
  const xTitre = useTransform(scrollYProgress, (v) => `${(1 - Math.min(Math.max(v, 0), 1)) * 45}%`);

  return (
    <section ref={ref} data-testid="lineup" aria-labelledby="titre-lineup" className="relative bg-kraft overflow-hidden pt-16 sm:pt-24 pb-20">
      <motion.h2
        id="titre-lineup"
        style={reduit ? undefined : { x: xTitre }}
        className="font-affiche text-nuit leading-[0.85] tracking-tight whitespace-nowrap text-[22vw] sm:text-[18vw] px-4 sm:px-8"
      >
        La vitrine
      </motion.h2>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="mt-6 sm:mt-8 max-w-xl text-base sm:text-lg font-semibold text-nuit/80">
          La boutique que vous visitiez vous attend.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <CarteBoutique b={boutique} />
        </div>
      </div>
    </section>
  );
}
