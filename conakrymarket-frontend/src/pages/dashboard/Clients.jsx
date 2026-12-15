import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiSearch, FiUsers } from 'react-icons/fi';
import { listerClients } from '../../services/marchand';
import { formatPrice } from '../../utils/formatPrice';
import Pagination from '../../components/dashboard/Pagination';
import LienTelephone from '../../components/LienTelephone';

const PAR_PAGE = 20;

// Recherche et page vivent dans l'URL : ?q=&page=
const Clients = () => {
  const [params, setParams] = useSearchParams();
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [recherche, setRecherche] = useState(params.get('q') || '');

  const q = params.get('q') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const appliquer = (nouveauQ, nouvellePage = 1) => {
    const p = new URLSearchParams();
    if (nouveauQ) p.set('q', nouveauQ);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p);
  };

  useEffect(() => {
    let annule = false;
    setErreur(false);
    listerClients({ ...(q && { q }), page, par_page: PAR_PAGE })
      .then((d) => !annule && setResultat(d))
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
  }, [q, page]);

  const clients = resultat?.clients || [];

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-black text-accent-dark mb-2">Clients</h1>
      <p className="text-gray-500 mb-6">{resultat ? `${resultat.total} client${resultat.total > 1 ? 's' : ''}` : 'Les personnes qui ont commandé dans votre boutique.'}</p>

      <form role="search" onSubmit={(e) => { e.preventDefault(); appliquer(recherche.trim()); }} className="relative w-full max-w-md mb-6">
        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="search" aria-label="Rechercher un client" value={recherche} onChange={(e) => setRecherche(e.target.value)}
          placeholder="Nom ou téléphone..."
          className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-sm"
        />
      </form>

      {erreur ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger vos clients.</p>
      ) : !resultat ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>
      ) : clients.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center">
          <FiUsers size={48} className="mx-auto text-gray-200 mb-3" />
          <p className="text-gray-500">{q ? 'Aucun client ne correspond à cette recherche.' : 'Aucun client pour le moment.'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-4 py-3">Nom</th>
                <th className="px-4 py-3">Téléphone</th>
                <th className="px-4 py-3 text-right">Commandes</th>
                <th className="px-4 py-3 text-right">Total des achats</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {clients.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-gray-800">{c.nom}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <LienTelephone numero={c.telephone} className="hover:text-primary underline-offset-4 hover:underline" />
                  </td>
                  <td className="px-4 py-3 text-right">{c.nb_commandes}</td>
                  <td className="px-4 py-3 text-right font-bold text-primary">{formatPrice(c.total_achats)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={(p) => appliquer(q, p)} />}
    </div>
  );
};

export default Clients;
