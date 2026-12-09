import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FiMail, FiFilter } from 'react-icons/fi';
import { listerNotifications, renvoyerNotification } from '../../services/admin';
import { formatDate } from '../../utils/formatDate';
import Pagination from '../../components/dashboard/Pagination';
import { Alerte, Chargement, SILENCIEUX, texteErreur } from '../../components/admin/commun';

const STATUTS = { echec: 'Échec', en_attente: 'En attente', envoye: 'Envoyé' };

const Emails = () => {
  const [statut, setStatut] = useState('echec');
  const [page, setPage] = useState(1);
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');
  const [chargementEchoue, setChargementEchoue] = useState(false);
  const [enCours, setEnCours] = useState('');

  const derniere = useRef(0);
  const charger = useCallback(() => {
    const numero = ++derniere.current;
    return listerNotifications({ statut, page })
      .then((d) => {
        if (numero !== derniere.current) return;
        // Page devenue vide (dernière ligne traitée) : on recule d'une page.
        if (d.notifications.length === 0 && page > 1) { setPage(page - 1); return; }
        setResultat(d);
        setChargementEchoue(false);
      })
      .catch(() => { if (numero === derniere.current) setChargementEchoue(true); });
  }, [statut, page]);

  useEffect(() => {
    setResultat(null);
    charger();
    return () => { derniere.current += 1; };
  }, [charger]);

  const renvoyer = async (n) => {
    setEnCours(n.id);
    setErreur('');
    try {
      await renvoyerNotification(n.id, {}, SILENCIEUX);
      toast.success('Email remis en file d\'envoi');
    } catch (err) {
      setErreur(texteErreur(err, 'Renvoi impossible.'));
    } finally {
      setEnCours('');
    }
    await charger();
  };

  const notifications = resultat?.notifications || [];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiMail size={24} /></div>
        <div className="flex-1">
          <h1 className="text-3xl font-black text-accent-dark">Emails</h1>
          <p className="text-gray-500 mt-0.5 text-sm">{resultat ? `${resultat.total} email${resultat.total > 1 ? 's' : ''}` : 'Suivi des emails envoyés par la plateforme'}</p>
        </div>
        <div className="relative">
          <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
          <select aria-label="Filtrer par statut" value={statut} onChange={(e) => { setStatut(e.target.value); setPage(1); setErreur(''); }}
            className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary bg-white cursor-pointer">
            {Object.entries(STATUTS).map(([valeur, libelle]) => <option key={valeur} value={valeur}>{libelle}</option>)}
          </select>
        </div>
      </div>

      <Alerte texte={erreur} />

      {chargementEchoue ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les emails.</p>
      ) : !resultat ? (
        <Chargement />
      ) : notifications.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <h2 className="text-xl font-bold text-gray-700">Aucun email</h2>
        </div>
      ) : (
        <ul className="space-y-3">
          {notifications.map((n) => (
            <li key={n.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-bold text-gray-900 truncate">{n.sujet}</p>
                <p className="text-xs text-gray-500">{n.type} · {n.destinataire} · {formatDate(n.cree_le)}</p>
                {n.erreur && <p className="text-xs text-red-600 mt-1">{n.erreur} ({n.tentatives} tentative{n.tentatives > 1 ? 's' : ''})</p>}
              </div>
              <span className="text-xs font-bold text-gray-600">{STATUTS[n.statut] || n.statut}</span>
              {n.statut === 'echec' && !n.sensible && (
                <button type="button" disabled={enCours === n.id} onClick={() => renvoyer(n)} className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-xl font-bold text-sm disabled:opacity-60">Renvoyer</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {resultat && <Pagination page={page} total={resultat.total} parPage={resultat.par_page} onChange={setPage} />}
    </div>
  );
};

export default Emails;
