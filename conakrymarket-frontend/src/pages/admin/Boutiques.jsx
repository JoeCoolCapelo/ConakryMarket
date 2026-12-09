import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiShoppingBag, FiSearch, FiExternalLink } from 'react-icons/fi';
import { listerBoutiques } from '../../services/admin';
import { formatDate } from '../../utils/formatDate';
import Pagination from '../../components/dashboard/Pagination';
import { Chargement, StatutBoutique, STATUTS_BOUTIQUE } from '../../components/admin/commun';

// Filtres et page vivent dans l'URL : ?statut=&q=&page=
const Boutiques = () => {
  const [params, setParams] = useSearchParams();
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [recherche, setRecherche] = useState(params.get('q') || '');

  const statut = params.get('statut') || '';
  const q = params.get('q') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const appliquer = (nouveau, nouvellePage = 1) => {
    const p = new URLSearchParams();
    if (nouveau.statut) p.set('statut', nouveau.statut);
    if (nouveau.q) p.set('q', nouveau.q);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p);
  };

  useEffect(() => {
    let annule = false;
    setErreur(false);
    setResultat(null);
    listerBoutiques({ ...(statut && { statut }), ...(q && { q }), page })
      .then((d) => !annule && setResultat(d))
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
  }, [statut, q, page]);

  const boutiques = resultat?.boutiques || [];
  const filtre = Boolean(statut || q);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiShoppingBag size={24} /></div>
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Boutiques</h1>
          <p className="text-gray-500 mt-0.5 text-sm">{resultat ? `${resultat.total} boutique${resultat.total > 1 ? 's' : ''}` : 'Toutes les boutiques de la plateforme'}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 space-y-3">
        <form role="search" onSubmit={(e) => { e.preventDefault(); appliquer({ statut, q: recherche.trim() }); }} className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="search" aria-label="Rechercher une boutique" value={recherche} onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, slug ou email du propriétaire..."
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
        </form>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!statut} onClick={() => appliquer({ statut: '', q })} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${!statut ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:border-primary'}`}>Toutes</button>
          {Object.entries(STATUTS_BOUTIQUE).map(([valeur, { libelle }]) => (
            <button key={valeur} type="button" aria-pressed={statut === valeur} onClick={() => appliquer({ statut: valeur, q })} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${statut === valeur ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:border-primary'}`}>{libelle}</button>
          ))}
          {filtre && (
            <button type="button" onClick={() => { setRecherche(''); appliquer({}); }} className="px-4 py-2 text-sm text-gray-500 hover:text-primary font-medium">Réinitialiser</button>
          )}
        </div>
      </div>

      {erreur ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les boutiques.</p>
      ) : !resultat ? (
        <Chargement />
      ) : boutiques.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <h2 className="text-xl font-bold text-gray-700">{filtre ? 'Aucun résultat' : 'Aucune boutique'}</h2>
          {filtre && <p className="text-gray-500 mt-2">Essayez de modifier vos filtres.</p>}
        </div>
      ) : (
        <ul className="space-y-3">
          {boutiques.map((b) => (
            <li key={b.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex-1 min-w-0">
                <Link to={`/admin/boutiques/${b.id}`} className="font-black text-accent-dark hover:text-primary">{b.nom}</Link>
                <p className="text-xs text-gray-500 truncate">/b/{b.slug}{b.ville ? ` · ${b.ville}` : ''}</p>
                <p className="text-xs text-gray-600 truncate mt-1">{b.proprietaire?.nom} · {b.proprietaire?.email}</p>
              </div>
              <div className="text-xs text-gray-500 md:text-right">
                <p>{b.formule?.nom || 'Sans formule'}</p>
                <p>{b.nb_produits} produit{b.nb_produits > 1 ? 's' : ''} · {b.nb_commandes} commande{b.nb_commandes > 1 ? 's' : ''}</p>
                <p>Inscrite le {formatDate(b.cree_le)}</p>
              </div>
              <StatutBoutique statut={b.statut} />
              <a href={`/b/${b.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                Ouvrir la vitrine <FiExternalLink size={14} />
              </a>
            </li>
          ))}
        </ul>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={(p) => appliquer({ statut, q }, p)} />}
    </div>
  );
};

export default Boutiques;
