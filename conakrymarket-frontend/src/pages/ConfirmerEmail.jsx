import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import * as authService from '../services/auth';

const ADRESSE_PROPRE = '/confirmer-email';

const lireJeton = (ancre) => {
  try { return decodeURIComponent((ancre || '').replace(/^#/, '')); } catch { return ''; }
};

// Lien de l'email : /confirmer-email#<jeton>. Le jeton n'est jamais envoyé dans l'adresse au serveur.
const ConfirmerEmail = () => {
  const { hash } = useLocation();
  const [jeton] = useState(() => lireJeton(hash));
  const { isAuthenticated, utilisateur, mettreAJourUtilisateur } = useAuth();
  const [etat, setEtat] = useState(jeton ? 'en_cours' : 'invalide');
  const [message, setMessage] = useState('');
  const envoye = useRef(false);

  useEffect(() => {
    // Retire le jeton de la barre d'adresse et de l'historique.
    if (window.location.hash) window.history.replaceState(window.history.state, '', ADRESSE_PROPRE);
    if (!jeton || envoye.current) return;
    envoye.current = true;
    authService.confirmerEmail({ jeton }, { silencieux: true })
      .then((d) => {
        setMessage(d.message);
        setEtat('confirme');
        if (utilisateur) mettreAJourUtilisateur({ ...utilisateur, email_verifie: true });
      })
      .catch((err) => {
        const code = err?.response?.data?.code;
        setEtat(code === 'LIEN_INVALIDE' || err?.response?.status === 400 ? 'invalide' : 'erreur');
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const suite = isAuthenticated ? { to: '/dashboard', libelle: 'Ouvrir mon tableau de bord' } : { to: '/connexion', libelle: 'Se connecter' };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 pt-28 pb-16">
      <div className="max-w-md w-full bg-white rounded-3xl border border-gray-100 shadow-sm p-8 text-center">
        {etat === 'en_cours' && <p className="text-gray-600">Confirmation de votre adresse…</p>}
        {etat === 'confirme' && (
          <>
            <FiCheckCircle size={48} className="mx-auto text-green-600 mb-4" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Adresse confirmée</h1>
            <p className="text-gray-600 mb-6">{message || 'Votre boutique est maintenant visible par vos clients.'}</p>
            <Link to={suite.to} className="inline-block bg-primary text-white font-bold rounded-full px-6 py-3">{suite.libelle}</Link>
          </>
        )}
        {(etat === 'invalide' || etat === 'erreur') && (
          <>
            <FiAlertCircle size={48} className="mx-auto text-primary mb-4" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {etat === 'invalide' ? "Ce lien n'est plus valable" : 'Confirmation impossible pour le moment'}
            </h1>
            <p className="text-gray-600 mb-6">
              {etat === 'invalide'
                ? "Il a peut-être déjà servi ou expiré (48 heures). Si votre adresse est déjà confirmée, vous n'avez rien à faire ; sinon, demandez un nouveau lien depuis votre tableau de bord."
                : 'Vérifiez votre connexion internet puis rouvrez le lien de l’email.'}
            </p>
            <Link to={suite.to} className="inline-block bg-primary text-white font-bold rounded-full px-6 py-3">{suite.libelle}</Link>
          </>
        )}
      </div>
    </div>
  );
};

export default ConfirmerEmail;
