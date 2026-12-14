import React from 'react';
import { Link } from 'react-router-dom';

// Photo de mode (pull bordeaux) : Mohamad Khosravi sur Unsplash, licence Unsplash.
const PHOTO = 'https://images.unsplash.com/photo-1642886512785-b5fee9faad7f?auto=format&fit=crop&q=75';

/** Classes communes des champs des pages de connexion et d'inscription. */
export const classeChampAuth = (erreur = false, extra = '') =>
  `w-full px-4 py-3 bg-white border ${erreur ? 'border-red-400' : 'border-stone-200'} rounded-xl text-sm font-medium text-nuit placeholder:text-stone-400 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition ${extra}`;

export const classeLibelleAuth = 'block text-xs font-semibold text-stone-500 mb-1.5';

export const classeBoutonAuth =
  'w-full flex justify-center items-center gap-2 py-3.5 px-4 rounded-full text-sm font-bold text-white bg-primary hover:bg-primary-dark focus:outline-none focus:ring-4 focus:ring-primary/25 transition disabled:opacity-70 disabled:cursor-not-allowed';

/** Panneau photo : grande image biseautée sur la droite (en bas sur téléphone). */
function Panneau({ lien }) {
  return (
    <div className="relative overflow-hidden rounded-[1.6rem] bg-nuit h-60 sm:h-80 md:h-96 lg:h-auto lg:min-h-[34rem] 2xl:min-h-[42rem] [clip-path:polygon(0_0,100%_0,100%_84%,0_100%)] lg:[clip-path:polygon(0_0,100%_0,86%_100%,0_100%)]">
      <img
        src={`${PHOTO}&w=900`}
        srcSet={`${PHOTO}&w=600 600w, ${PHOTO}&w=900 900w, ${PHOTO}&w=1300 1300w`}
        sizes="(min-width: 1024px) 45vw, 100vw"
        alt="Homme portant un pull bordeaux"
        className="absolute inset-0 h-full w-full object-cover object-[50%_8%] sm:object-[50%_12%] lg:object-[50%_25%]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-nuit/55 via-transparent to-nuit/75" aria-hidden="true" />

      <div className="relative flex items-center justify-end sm:justify-between gap-3 p-4 sm:p-7">
        <p className="hidden sm:block text-sm font-bold text-white">Boutiques en ligne</p>
        {lien && (
          <Link to={lien.to} className="whitespace-nowrap rounded-full border border-white/80 px-4 py-1.5 text-xs font-bold text-white hover:bg-white hover:text-nuit transition">
            {lien.libelle}
          </Link>
        )}
      </div>

      <div className="absolute bottom-0 left-0 hidden lg:flex items-center gap-3 p-7">
        <img src="/logo.jpg" alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-white/80" />
        <div>
          <p className="text-base font-bold text-white">ConakryMarket</p>
          <p className="text-sm text-white/80">Vos commandes arrivent sur WhatsApp</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Cadre des pages de connexion et d'inscription : une carte blanche arrondie, la photo à gauche, le formulaire à droite.
 * - lienPanneau : { to, libelle } affiché en haut de la photo (vers l'autre page).
 * - large : formulaire plus large (inscription).
 */
export default function CadreAuth({ titre, sousTitre, lienPanneau, large = false, children }) {
  return (
    <div className="min-h-[calc(100svh-4rem)] bg-[#EFEBE7] px-3 py-4 sm:px-6 sm:py-6 lg:py-5 flex items-center justify-center">
      <div className={`w-full ${large ? 'max-w-6xl 2xl:max-w-7xl' : 'max-w-5xl 2xl:max-w-6xl'} grid lg:grid-cols-[1fr_1.08fr] bg-white rounded-[2rem] p-2.5 sm:p-3 shadow-[0_30px_80px_-30px_rgba(23,10,14,0.35)]`}>
        <Panneau lien={lienPanneau} />

        <div className="flex flex-col px-3 pt-6 pb-4 sm:px-10 sm:pt-7 lg:px-12 lg:pt-6">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="text-lg font-black tracking-tight text-nuit">
              Conakry<span className="text-primary">Market</span>
            </Link>
            <Link to="/" className="whitespace-nowrap rounded-full border border-stone-200 px-3.5 py-1.5 text-xs font-bold text-stone-600 hover:border-primary hover:text-primary transition">
              Retour à l'accueil
            </Link>
          </div>

          <div className={`flex-1 flex flex-col justify-center py-8 ${large ? 'lg:py-5' : 'lg:py-10'}`}>
            <div className={`w-full mx-auto ${large ? 'max-w-lg' : 'max-w-sm'}`}>
              <h1 className={`text-center text-4xl font-black tracking-tight text-nuit ${large ? 'sm:text-[2.6rem]' : 'sm:text-5xl'}`}>{titre}</h1>
              <p className="mt-2 text-center text-sm text-stone-500">{sousTitre}</p>
              <div className={large ? 'mt-6' : 'mt-8'}>{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
