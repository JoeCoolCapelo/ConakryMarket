import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiShield } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';
import * as authService from '../../services/auth';
import { ListeCodesSecours } from '../auth/EtapeDeuxFacteurs';

const classeChamp = 'w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-primary focus:bg-white text-sm';
const messageErreur = (err, defaut) => err?.response?.data?.message || defaut;

// Profil admin : état du 2FA (obligatoire), nouveaux codes de secours, désactivation.
const SectionDeuxFacteurs = () => {
  const { deconnexion } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState(null); // null | 'codes' | 'desactiver'
  const [code, setCode] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [codes, setCodes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  const ouvrir = (m) => { setMode(m); setCode(''); setMotDePasse(''); setErreur(''); setCodes(null); };

  const soumettre = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    try {
      if (mode === 'codes') {
        const d = await authService.codesSecours2fa({ code }, { silencieux: true });
        setCodes(d.codes_secours);
        setMode(null);
      } else {
        const d = await authService.desactiver2fa({ mot_de_passe: motDePasse, code }, { silencieux: true });
        toast.success(d.message);
        deconnexion();
        navigate('/connexion', { replace: true });
      }
    } catch (err) {
      setErreur(messageErreur(err, 'Opération impossible pour le moment. Réessayez.'));
    } finally {
      setOccupe(false);
    }
  };

  return (
    <section aria-labelledby="titre-2fa" className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6 space-y-4">
      <div className="flex items-start gap-3">
        <FiShield className="text-green-600 mt-1 flex-shrink-0" size={22} aria-hidden="true" />
        <div>
          <h2 id="titre-2fa" className="text-lg font-bold text-accent-dark">Double authentification : activée</h2>
          <p className="text-sm text-gray-500">À chaque connexion, un code de votre application d'authentification est demandé en plus du mot de passe.</p>
        </div>
      </div>

      {codes && (
        <div className="space-y-2">
          <p className="text-sm text-gray-600">Vos nouveaux codes de secours (les anciens ne marchent plus). Notez-les : ils ne seront plus affichés.</p>
          <ListeCodesSecours codes={codes} />
        </div>
      )}

      {mode ? (
        <form onSubmit={soumettre} className="space-y-3 border-t border-gray-100 pt-4">
          {mode === 'desactiver' && (
            <div>
              <label htmlFor="mdp-2fa" className="block text-sm font-semibold text-gray-700 mb-1">Mot de passe</label>
              <input id="mdp-2fa" type="password" required autoComplete="current-password" className={classeChamp} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
            </div>
          )}
          <div>
            <label htmlFor="code-profil-2fa" className="block text-sm font-semibold text-gray-700 mb-1">Code de votre application</label>
            <input id="code-profil-2fa" required autoComplete="one-time-code" maxLength={20} className={classeChamp} value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          {mode === 'desactiver' && (
            <p className="text-sm text-orange-700">Vous serez déconnecté, et la double authentification vous sera redemandée à la prochaine connexion.</p>
          )}
          {erreur && <p role="alert" className="text-sm text-red-600">{erreur}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={occupe} className="bg-primary text-white font-bold rounded-xl px-5 py-2.5 disabled:opacity-60">
              {mode === 'codes' ? 'Générer de nouveaux codes' : 'Désactiver'}
            </button>
            <button type="button" onClick={() => ouvrir(null)} className="font-semibold text-gray-500 px-3">Annuler</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => ouvrir('codes')} className="bg-gray-100 text-gray-900 font-bold rounded-xl px-5 py-2.5">Nouveaux codes de secours</button>
          <button type="button" onClick={() => ouvrir('desactiver')} className="text-red-600 font-bold rounded-xl px-5 py-2.5 hover:bg-red-50">Désactiver</button>
        </div>
      )}
    </section>
  );
};

export default SectionDeuxFacteurs;
