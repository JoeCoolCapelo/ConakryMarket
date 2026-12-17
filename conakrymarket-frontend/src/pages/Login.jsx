import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import CadreAuth, { classeBoutonAuth, classeChampAuth, classeLibelleAuth } from '../components/auth/CadreAuth';
import { useAuth } from '../hooks/useAuth';
import { cibleApresConnexion } from '../routes/Gardes';
import EtapeDeuxFacteurs from '../components/auth/EtapeDeuxFacteurs';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState('');
  const { connexion, ouvrirSession } = useAuth();
  const [etape2fa, setEtape2fa] = useState(null); // { deux_facteurs: 'requis' | 'a_configurer', jeton_2fa }
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // URLSearchParams décode `retour`, qu'il arrive encodé (gardes) ou non (intercepteur axios).
  const allerAuxPages = (user) => navigate(cibleApresConnexion(searchParams.get('retour'), user.role), { replace: true });

  if (etape2fa) {
    return (
      <EtapeDeuxFacteurs
        etape={etape2fa}
        onSession={(data) => { ouvrirSession(data); allerAuxPages(data.user); }}
        onRetour={(message) => { setEtape2fa(null); setPassword(''); setErreur(message || ''); }}
      />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErreur('');
    try {
      const data = await connexion({ email, mot_de_passe: password }, { silencieux: true });
      if (data.deux_facteurs) {
        setEtape2fa(data);
        return;
      }
      allerAuxPages(data.user);
    } catch (error) {
      setErreur(error?.response?.data?.message || 'Connexion impossible pour le moment. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CadreAuth titre="Bon retour" sousTitre="Connectez-vous à votre espace ConakryMarket." lienPanneau={{ to: '/inscription', libelle: 'Créer ma boutique' }}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email" className={classeLibelleAuth}>Adresse email</label>
          <input
            id="email" type="email" required autoComplete="email"
            className={classeChampAuth()}
            placeholder="votre@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="mot_de_passe" className={classeLibelleAuth}>Mot de passe</label>
          <div className="relative">
            <input
              id="mot_de_passe" type={showPassword ? 'text' : 'password'} required autoComplete="current-password"
              className={classeChampAuth(false, 'pr-12')}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-stone-400 hover:text-primary transition-colors">
              {showPassword ? <FiEyeOff size={17} /> : <FiEye size={17} />}
            </button>
          </div>
          <div className="mt-2 text-right">
            <Link to="/mot-de-passe-oublie" className="text-xs font-semibold text-primary hover:underline">Mot de passe oublié ?</Link>
          </div>
        </div>

        {erreur && (
          <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{erreur}</p>
        )}

        <button type="submit" disabled={loading} className={classeBoutonAuth}>
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            'Se connecter'
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Pas encore de boutique ?{' '}
        <Link to="/inscription" className="font-bold text-primary hover:text-primary-dark">Créer ma boutique</Link>
      </p>
    </CadreAuth>
  );
};

export default Login;
