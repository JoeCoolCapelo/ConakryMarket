import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiSend } from 'react-icons/fi';
import * as authService from '../services/auth';
import { erreursParChamp } from '../utils/erreursChamps';

const MotDePasseOublie = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErreur('');
    try {
      const data = await authService.motDePasseOublie({ email }, { silencieux: true });
      // Message générique de l'API : identique que le compte existe ou non.
      setMessage(data.message);
    } catch (error) {
      setErreur(erreursParChamp(error).email || error?.response?.data?.message || 'Envoi impossible pour le moment. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6 py-12 bg-gray-50/50">
      <div className="max-w-md w-full bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.06)] p-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
            <FiSend className="text-primary" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">Mot de passe oublié</h1>
            <p className="text-gray-500 font-medium text-sm mt-0.5">Recevez un lien pour en choisir un nouveau.</p>
          </div>
        </div>

        {message ? (
          <p role="status" className="text-sm font-semibold text-green-700 bg-green-50 border border-green-100 rounded-xl px-4 py-3">{message}</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-black text-gray-700 mb-2 uppercase tracking-widest">Adresse email</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <FiMail className="text-gray-400 group-focus-within:text-primary transition-colors" size={17} />
                </div>
                <input
                  id="email" type="email" required
                  className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-primary focus:bg-white transition-all text-gray-900 font-semibold text-sm placeholder:font-normal placeholder:text-gray-400"
                  placeholder="votre@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {erreur && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{erreur}</p>}
            </div>
            <button
              type="submit" disabled={loading}
              className="w-full flex justify-center items-center gap-2.5 py-4 px-4 rounded-2xl shadow-lg shadow-primary/30 text-base font-black text-white bg-primary hover:bg-primary-dark transition-all disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Envoyer le lien'}
            </button>
          </form>
        )}

        <div className="text-center mt-6 pt-6 border-t border-gray-100">
          <Link to="/connexion" className="text-sm font-black text-primary hover:text-primary-dark transition-colors">Retour à la connexion</Link>
        </div>
      </div>
    </div>
  );
};

export default MotDePasseOublie;
