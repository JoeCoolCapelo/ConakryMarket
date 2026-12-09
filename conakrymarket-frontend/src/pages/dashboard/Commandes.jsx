import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiBox, FiSearch, FiFilter, FiCreditCard } from 'react-icons/fi';
import { listerCommandes } from '../../services/marchand';
import { formatDate } from '../../utils/formatDate';
import { formatPrice } from '../../utils/formatPrice';
import { libelleMoyen } from '../../components/vitrine/InstructionsPaiement';
import StatutCommande, { STATUTS_COMMANDE } from '../../components/dashboard/StatutCommande';
import Pagination from '../../components/dashboard/Pagination';

const PAR_PAGE = 20;
const CHAMPS_FILTRES = ['statut', 'q'];

// Filtres et page vivent dans l'URL : ?statut=&q=&page=
const Commandes = () => {
  const [params, setParams] = useSearchParams();
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [recherche, setRecherche] = useState(params.get('q') || '');

  const filtres = Object.fromEntries(CHAMPS_FILTRES.filter((c) => params.get(c)).map((c) => [c, params.get(c)]));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const cle = params.toString();

  const appliquer = (nouveaux, nouvellePage = 1) => {
    const p = new URLSearchParams();
    for (const c of CHAMPS_FILTRES) if (nouveaux[c]) p.set(c, nouveaux[c]);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p);
  };

  useEffect(() => {
    let annule = false;
    setErreur(false);
    listerCommandes({ ...filtres, page, par_page: PAR_PAGE })
      .then((d) => !annule && setResultat(d))
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const commandes = resultat?.commandes || [];
  const filtre = Object.keys(filtres).length > 0;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiBox size={24} /></div>
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Commandes</h1>
          <p className="text-gray-500 mt-0.5 text-sm">{resultat ? `${resultat.total} commande${resultat.total > 1 ? 's' : ''}` : 'Gérez les commandes de vos clients'}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <form role="search" onSubmit={(e) => { e.preventDefault(); appliquer({ ...filtres, q: recherche.trim() }); }} className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="search" aria-label="Rechercher une commande" value={recherche} onChange={(e) => setRecherche(e.target.value)}
            placeholder="N° de commande ou téléphone du client..."
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
        </form>
        <div className="relative">
          <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
          <select
            aria-label="Filtrer par statut" value={filtres.statut || ''} onChange={(e) => appliquer({ ...filtres, statut: e.target.value })}
            className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary bg-white cursor-pointer"
          >
            <option value="">Tous les statuts</option>
            {Object.entries(STATUTS_COMMANDE).map(([valeur, { libelle }]) => <option key={valeur} value={valeur}>{libelle}</option>)}
          </select>
        </div>
        {filtre && (
          <button type="button" onClick={() => { setRecherche(''); appliquer({}); }} className="px-4 py-2.5 text-sm text-gray-500 hover:text-primary border border-gray-200 rounded-xl font-medium">
            Réinitialiser
          </button>
        )}
      </div>

      {erreur ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger vos commandes.</p>
      ) : !resultat ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>
      ) : commandes.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <FiBox size={64} className="mx-auto text-gray-300 mb-4" />
          <h2 className="text-xl font-bold text-gray-700">{filtre ? 'Aucun résultat' : 'Aucune commande'}</h2>
          <p className="text-gray-500 mt-2">{filtre ? 'Essayez de modifier vos filtres.' : "Vous n'avez pas encore reçu de commande."}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {commandes.map((c) => (
            <li key={c.id} data-commande={c.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-all p-4 flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-0.5">Commande</p>
                  <Link to={`/dashboard/commandes/${c.id}`} className="font-mono text-gray-900 font-black text-sm hover:text-primary">{c.reference}</Link>
                </div>
                <StatutCommande statut={c.statut} />
              </div>
              <div className="flex justify-between items-end mb-4">
                <div>
                  <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-0.5">Total</p>
                  <p className="text-xl font-black text-primary">{formatPrice(c.montant_total)}</p>
                </div>
                <p className="text-xs font-bold text-gray-800">{formatDate(c.cree_le)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 mt-auto">
                <p className="text-sm font-bold text-gray-800 truncate">{c.client_nom}</p>
                <p className="text-xs text-gray-600">{c.client_telephone}</p>
                <p className="text-[10px] text-gray-600 mt-1.5 font-bold flex items-center gap-1">
                  <FiCreditCard size={12} className="text-gray-500" /> {libelleMoyen(c.mode_paiement)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={(p) => appliquer(filtres, p)} />}
    </div>
  );
};

export default Commandes;
