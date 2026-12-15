import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { CarteBoutique } from '../components/accueil/LineupBoutiques';
import Pagination from '../components/dashboard/Pagination';
import { toutesBoutiques } from '../services/plateforme';

const PAR_PAGE = 24;

// Toutes les boutiques en ligne, dans l'ordre d'arrivée. Recherche et page vivent dans l'URL : ?q=&page=
const Boutiques = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [recherche, setRecherche] = useState(q);
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => setRecherche(q), [q]);

  useEffect(() => {
    let actif = true;
    setErreur(false);
    toutesBoutiques({ ...(q ? { q } : {}), page, par_page: PAR_PAGE })
      .then((d) => actif && setResultat(d))
      .catch(() => actif && setErreur(true));
    return () => { actif = false; };
  }, [q, page]);

  const appliquer = (nouveauQ, nouvellePage = 1) => {
    const suivant = {};
    if (nouveauQ) suivant.q = nouveauQ;
    if (nouvellePage > 1) suivant.page = String(nouvellePage);
    setParams(suivant);
    window.scrollTo?.(0, 0);
  };

  return (
    <div className="bg-kraft min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
        <h1 className="font-affiche text-nuit leading-[0.9] text-6xl sm:text-8xl">Toutes les boutiques</h1>
        <p className="mt-4 max-w-xl text-base sm:text-lg font-semibold text-nuit/80">
          Les commerçants de Guinée qui vendent sur ConakryMarket, du premier arrivé au dernier.
        </p>

        <form role="search" onSubmit={(e) => { e.preventDefault(); appliquer(recherche.trim()); }} className="mt-8 flex gap-2 max-w-xl">
          <div className="relative flex-1">
            <FiSearch aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-nuit/50" size={18} />
            <input
              type="search" aria-label="Rechercher une boutique" placeholder="Nom de la boutique ou ville" maxLength={100}
              value={recherche} onChange={(e) => setRecherche(e.target.value)}
              className="w-full rounded-full border border-nuit/15 bg-white pl-11 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <button type="submit" className="rounded-full bg-nuit text-white px-5 py-3 text-sm font-bold hover:bg-primary transition-colors">Rechercher</button>
        </form>

        {erreur && <p role="alert" className="mt-10 text-center text-red-700">Impossible de charger les boutiques. Réessayez dans un instant.</p>}
        {!erreur && !resultat && <p className="mt-10 text-center text-nuit/60">Chargement…</p>}
        {!erreur && resultat && (
          <>
            <p className="mt-8 text-sm font-bold text-nuit/60">
              {resultat.total} boutique{resultat.total > 1 ? 's' : ''}{q ? ` pour « ${q} »` : ''}
            </p>
            {resultat.boutiques.length === 0 ? (
              <p className="mt-10 text-center text-nuit/70">{q ? 'Aucune boutique ne correspond à cette recherche.' : 'Aucune boutique en ligne pour le moment.'}</p>
            ) : (
              <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {resultat.boutiques.map((b) => <li key={b.slug}><CarteBoutique b={b} /></li>)}
              </ul>
            )}
            <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={(p) => appliquer(q, p)} />
          </>
        )}
      </div>
    </div>
  );
};

export default Boutiques;
