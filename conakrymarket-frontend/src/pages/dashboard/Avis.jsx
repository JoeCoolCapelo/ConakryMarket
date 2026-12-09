import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiStar, FiEye, FiEyeOff } from 'react-icons/fi';
import { listerAvis, modifierAvis } from '../../services/marchand';
import { formatDate } from '../../utils/formatDate';
import Pagination from '../../components/dashboard/Pagination';

const PAR_PAGE = 20;
const SILENCIEUX = { silencieux: true };

// Filtre et page vivent dans l'URL : ?masque=true|false&page=
const Avis = () => {
  const [params, setParams] = useSearchParams();
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(null);

  const masque = params.get('masque') === 'true' || params.get('masque') === 'false' ? params.get('masque') : '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const appliquer = (nouveauMasque, nouvellePage = 1) => {
    const p = new URLSearchParams();
    if (nouveauMasque) p.set('masque', nouveauMasque);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p);
  };

  useEffect(() => {
    let annule = false;
    setErreur('');
    listerAvis({ ...(masque && { masque }), page, par_page: PAR_PAGE })
      .then((d) => !annule && setResultat(d))
      .catch(() => !annule && setErreur('Impossible de charger les avis.'));
    return () => { annule = true; };
  }, [masque, page]);

  const basculer = async (avis) => {
    setOccupe(avis.id);
    setErreur('');
    try {
      const d = await modifierAvis(avis.id, { masque: !avis.masque }, SILENCIEUX);
      setResultat((r) => ({ ...r, avis: r.avis.map((a) => (a.id === avis.id ? d.avis : a)) }));
    } catch (err) {
      setErreur(err?.response?.data?.message || 'Modification impossible.');
    } finally {
      setOccupe(null);
    }
  };

  const liste = resultat?.avis || [];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Avis clients</h1>
          <p className="text-gray-500 mt-1">Masquez les avis qui ne doivent pas apparaître dans votre vitrine.</p>
        </div>
        <select aria-label="Filtrer les avis" value={masque} onChange={(e) => appliquer(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm">
          <option value="">Tous les avis</option>
          <option value="false">Visibles</option>
          <option value="true">Masqués</option>
        </select>
      </div>

      {erreur && <p role="alert" className="mb-4 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{erreur}</p>}

      {!resultat ? (
        !erreur && <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>
      ) : liste.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center">
          <FiStar size={48} className="mx-auto text-gray-200 mb-3" />
          <p className="text-gray-500">Aucun avis</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {liste.map((a) => (
            <li key={a.id} className={`bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex gap-4 ${a.masque ? 'opacity-60' : ''}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-bold text-gray-800">{a.nom_client}</span>
                  <span className="flex items-center gap-1 text-sm text-yellow-500"><FiStar className="fill-yellow-400" /> {a.note}/5</span>
                  {a.masque && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-xs font-semibold">Masqué</span>}
                </div>
                <p className="text-xs text-gray-400 mb-2">{a.produit.nom} · {formatDate(a.cree_le)}</p>
                {a.commentaire && <p className="text-gray-700 text-sm">{a.commentaire}</p>}
              </div>
              <button
                type="button" disabled={occupe === a.id} onClick={() => basculer(a)}
                className="self-start flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold bg-gray-50 text-gray-700 hover:bg-primary/10 hover:text-primary disabled:opacity-60"
              >
                {a.masque ? <FiEye size={14} /> : <FiEyeOff size={14} />}
                {a.masque ? 'Afficher' : 'Masquer'}
              </button>
            </li>
          ))}
        </ul>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={(p) => appliquer(masque, p)} />}
    </div>
  );
};

export default Avis;
