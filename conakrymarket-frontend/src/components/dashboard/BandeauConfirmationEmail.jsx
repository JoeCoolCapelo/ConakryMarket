import React, { useEffect, useState } from 'react';
import { FiMail } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';
import * as authService from '../../services/auth';

// Tant que l'adresse n'est pas confirmée, la boutique est cachée au public : on le dit et on propose de renvoyer le lien.
// Absent pour les anciens comptes stockés sans `email_verifie` (tous confirmés).
const BandeauConfirmationEmail = () => {
  const { utilisateur, mettreAJourUtilisateur } = useAuth();
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState('');
  const aConfirmer = utilisateur?.role === 'marchand' && utilisateur.email_verifie === false;

  // L'adresse a pu être confirmée ailleurs (sur le téléphone, depuis l'appli mail) : on relit le compte.
  useEffect(() => {
    if (!aConfirmer) return undefined;
    let annule = false;
    authService.moi()
      .then((d) => { if (!annule && d?.user?.email_verifie) mettreAJourUtilisateur(d.user); })
      .catch(() => {});
    return () => { annule = true; };
  }, [aConfirmer]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!aConfirmer) return null;

  const renvoyer = async () => {
    setEnvoi(true);
    setMessage('');
    try {
      await authService.renvoyerConfirmation({ silencieux: true });
      setMessage(`Email envoyé à ${utilisateur.email}. Pensez à regarder dans les courriers indésirables.`);
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Envoi impossible pour le moment. Réessayez dans quelques minutes.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div role="alert" className="bg-orange-50 border-l-4 border-primary p-4 rounded-r-lg shadow-sm flex items-start gap-3">
      <FiMail className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
      <div className="text-sm text-orange-900 space-y-2">
        <p>
          Confirmez votre adresse <strong>{utilisateur.email}</strong> pour publier votre boutique : tant que ce n'est pas fait,
          vos clients voient « Boutique en préparation ». Cliquez sur le bouton de l'email que nous vous avons envoyé.
        </p>
        <button type="button" onClick={renvoyer} disabled={envoi} className="font-semibold underline underline-offset-2 hover:text-primary disabled:opacity-60">
          {envoi ? 'Envoi…' : "Renvoyer l'email"}
        </button>
        {message && <p aria-live="polite">{message}</p>}
      </div>
    </div>
  );
};

export default BandeauConfirmationEmail;
