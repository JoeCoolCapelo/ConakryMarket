import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCreditCard, FiAlertTriangle } from 'react-icons/fi';
import { listerAbonnements, validerAbonnement, refuserAbonnement } from '../../services/admin';
import { formatDate } from '../../utils/formatDate';
import { formatPrice } from '../../utils/formatPrice';
import Pagination from '../../components/dashboard/Pagination';
import { Alerte, Chargement, FenetreSaisie, SILENCIEUX } from '../../components/admin/commun';

const ONGLETS = [
  { statut: 'en_attente', libelle: 'En attente' },
  { statut: 'valide', libelle: 'Validés' },
  { statut: 'refuse', libelle: 'Refusés' },
];

const Paiements = () => {
  const [statut, setStatut] = useState('en_attente');
  const [page, setPage] = useState(1);
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');
  const [action, setAction] = useState(null); // { type: 'valider'|'refuser', demande }

  // Seule la dernière requête lancée met la liste à jour (changement d'onglet ou de page en cours de chargement).
  const derniere = useRef(0);
  const charger = useCallback(() => {
    const numero = ++derniere.current;
    return listerAbonnements({ statut, page })
      .then((d) => {
        if (numero !== derniere.current) return;
        // Dernière ligne de la page traitée : on recule d'une page plutôt que d'afficher une page vide.
        if (d.abonnements.length === 0 && page > 1) setPage(page - 1);
        else setResultat(d);
      })
      .catch(() => { if (numero === derniere.current) setErreur('chargement'); });
  }, [statut, page]);

  useEffect(() => {
    setResultat(null);
    charger();
    return () => { derniere.current += 1; };
  }, [charger]);

  const changerOnglet = (s) => { setStatut(s); setPage(1); setErreur(''); };

  // Un 409 DEMANDE_DEJA_TRAITEE (traitée entre-temps par un autre admin) : on affiche le message et on recharge.
  const traiter = async (appel, succes) => {
    try {
      await appel();
    } catch (err) {
      if (err?.response?.status === 409 && err.response.data?.code === 'DEMANDE_DEJA_TRAITEE') {
        setErreur(err.response.data.message || 'Cette demande a déjà été traitée.');
        setAction(null);
        await charger();
        return;
      }
      throw err;
    }
    setAction(null);
    setErreur('');
    toast.success(succes);
    await charger();
  };

  const valider = (demande, note) => traiter(() => validerAbonnement(demande.id, note ? { note } : {}, SILENCIEUX), 'Paiement validé');
  const refuser = (demande, motif) => traiter(() => refuserAbonnement(demande.id, { note: motif }, SILENCIEUX), 'Paiement refusé');

  const demandes = resultat?.abonnements || [];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiCreditCard size={24} /></div>
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Paiements d'abonnement</h1>
          <p className="text-gray-500 mt-0.5 text-sm">Vérifiez la réception du paiement avant de valider une demande.</p>
        </div>
      </div>

      <div role="tablist" aria-label="Statut des demandes" className="flex gap-2 mb-6">
        {ONGLETS.map((o) => (
          <button key={o.statut} type="button" role="tab" aria-selected={statut === o.statut} onClick={() => changerOnglet(o.statut)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${statut === o.statut ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:border-primary'}`}>
            {o.libelle}
          </button>
        ))}
      </div>

      <Alerte texte={erreur && erreur !== 'chargement' ? erreur : ''} />

      {erreur === 'chargement' ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les demandes.</p>
      ) : !resultat ? (
        <Chargement />
      ) : demandes.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <h2 className="text-xl font-bold text-gray-700">Aucune demande</h2>
        </div>
      ) : (
        <ul className="space-y-3">
          {demandes.map((d) => (
            <li key={d.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex-1 min-w-0">
                <Link to={`/admin/boutiques/${d.boutique.id}`} className="font-black text-accent-dark hover:text-primary">{d.boutique.nom}</Link>
                <p className="text-xs text-gray-500">{d.formule?.nom} · {d.duree} · demandé le {formatDate(d.cree_le)}</p>
                <p className="text-sm mt-1">
                  <span className="text-gray-500">Référence :</span> <span className="font-mono font-bold text-gray-800">{d.reference}</span>
                  {d.reference_deja_utilisee && (
                    <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 text-xs font-bold">
                      <FiAlertTriangle size={12} /> Référence déjà utilisée
                    </span>
                  )}
                </p>
                {d.note && <p className="text-xs text-gray-600 mt-1">Note du marchand : {d.note}</p>}
                {d.note_admin && <p className="text-xs text-gray-600 mt-1">Note admin : {d.note_admin}</p>}
              </div>
              <p className="text-xl font-black text-primary">{formatPrice(d.montant)}</p>
              {statut === 'en_attente' && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAction({ type: 'valider', demande: d })} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-bold text-sm">Valider</button>
                  <button type="button" onClick={() => setAction({ type: 'refuser', demande: d })} className="border border-red-200 text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl font-bold text-sm">Refuser</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={setPage} />}

      {action?.type === 'valider' && (
        <FenetreSaisie titre={`Valider le paiement de ${action.demande.boutique.nom}`} libelle="Note (facultative)" confirmer="Confirmer la validation"
          onConfirmer={(note) => valider(action.demande, note)} onFermer={() => setAction(null)} />
      )}
      {action?.type === 'refuser' && (
        <FenetreSaisie titre={`Refuser le paiement de ${action.demande.boutique.nom}`} libelle="Motif du refus" obligatoire danger confirmer="Confirmer le refus"
          onConfirmer={(motif) => refuser(action.demande, motif)} onFermer={() => setAction(null)} />
      )}
    </div>
  );
};

export default Paiements;
