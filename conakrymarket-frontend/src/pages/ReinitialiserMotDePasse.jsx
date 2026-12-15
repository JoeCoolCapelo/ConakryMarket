import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiLock } from 'react-icons/fi';
import * as authService from '../services/auth';
import { erreursParChamp } from '../utils/erreursChamps';

const classeChamp = 'w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-primary focus:bg-white transition-all text-gray-900 font-semibold text-sm placeholder:font-normal placeholder:text-gray-400';

const ADRESSE_PROPRE = '/reinitialiser-mot-de-passe';

// Jeton du lien : après « # » (liens actuels, jamais envoyé au serveur) ou dans le chemin (anciens liens).
const lireJeton = (parametre, ancre) => {
  if (parametre) return parametre;
  try { return decodeURIComponent((ancre || '').replace(/^#/, '')); } catch { return ''; }
};

const ReinitialiserMotDePasse = () => {
  const { jeton: parametre } = useParams();
  const { hash } = useLocation();
  // Lu une seule fois : le jeton reste en mémoire, puis l'adresse est nettoyée.
  const [jeton] = useState(() => lireJeton(parametre, hash));
  const navigate = useNavigate();
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [erreurs, setErreurs] = useState({});
  const [jetonInvalide, setJetonInvalide] = useState(() => !jeton);

  // Retire le jeton de la barre d'adresse et de l'historique (capture d'écran, retour arrière, ordinateur partagé).
  useEffect(() => {
    if (window.location.pathname !== ADRESSE_PROPRE || window.location.hash) {
      window.history.replaceState(window.history.state, '', ADRESSE_PROPRE);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (motDePasse !== confirmation) {
      setErreurs({ confirmation: 'Les mots de passe ne sont pas identiques.' });
      return;
    }
    setLoading(true);
    setErreurs({});
    try {
      const data = await authService.reinitialiser({ jeton, mot_de_passe: motDePasse }, { silencieux: true });
      toast.success(data.message || 'Mot de passe modifié. Vous pouvez vous connecter.');
      navigate('/connexion', { replace: true });
    } catch (error) {
      if (error?.response?.data?.code === 'JETON_INVALIDE') {
        setJetonInvalide(true);
      } else {
        const parChamp = erreursParChamp(error);
        setErreurs(Object.keys(parChamp).length
          ? { mot_de_passe: parChamp.mot_de_passe, general: parChamp.mot_de_passe ? undefined : Object.values(parChamp)[0] }
          : { general: error?.response?.data?.message || 'Modification impossible pour le moment. Veuillez réessayer.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 py-12 bg-gray-50/50">
      <div className="max-w-md w-full bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.06)] p-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
            <FiLock className="text-primary" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">Nouveau mot de passe</h1>
            <p className="text-gray-500 font-medium text-sm mt-0.5">Choisissez un mot de passe d'au moins 8 caractères.</p>
          </div>
        </div>

        {jetonInvalide ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">Lien invalide ou expiré</p>
            <Link to="/mot-de-passe-oublie" className="block text-center py-3.5 px-4 rounded-2xl bg-primary text-white font-black hover:bg-primary-dark transition-colors">
              Demander un nouveau lien
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {erreurs.general && <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{erreurs.general}</p>}
            <div>
              <label htmlFor="mot_de_passe" className="block text-xs font-black text-gray-700 mb-2 uppercase tracking-widest">Nouveau mot de passe</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <FiLock className="text-gray-400 group-focus-within:text-primary transition-colors" size={17} />
                </div>
                <input id="mot_de_passe" type="password" required minLength={8} className={classeChamp} placeholder="Min. 8 caractères"
                  value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} aria-invalid={!!erreurs.mot_de_passe} />
              </div>
              {erreurs.mot_de_passe && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{erreurs.mot_de_passe}</p>}
            </div>
            <div>
              <label htmlFor="confirmation" className="block text-xs font-black text-gray-700 mb-2 uppercase tracking-widest">Confirmer le mot de passe</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <FiLock className="text-gray-400 group-focus-within:text-primary transition-colors" size={17} />
                </div>
                <input id="confirmation" type="password" required className={classeChamp} placeholder="Répétez le mot de passe"
                  value={confirmation} onChange={(e) => setConfirmation(e.target.value)} aria-invalid={!!erreurs.confirmation} />
              </div>
              {erreurs.confirmation && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{erreurs.confirmation}</p>}
            </div>
            <button
              type="submit" disabled={loading}
              className="w-full flex justify-center items-center gap-2.5 py-4 px-4 rounded-2xl shadow-lg shadow-primary/30 text-base font-black text-white bg-primary hover:bg-primary-dark transition-all disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Changer le mot de passe'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ReinitialiserMotDePasse;
