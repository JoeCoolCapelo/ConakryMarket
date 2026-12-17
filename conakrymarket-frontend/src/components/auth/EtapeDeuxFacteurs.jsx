import React, { useEffect, useRef, useState } from 'react';
import { FiShield } from 'react-icons/fi';
import CadreAuth, { classeBoutonAuth, classeChampAuth, classeLibelleAuth } from './CadreAuth';
import * as authService from '../../services/auth';

const messageErreur = (err, defaut) => err?.response?.data?.message || defaut;
const jetonPerdu = (err) => err?.response?.data?.code === 'JETON_2FA_INVALIDE';

// Champ du code : chiffres (appli) ou lettres (code de secours), sans correction automatique.
const ChampCode = ({ id, valeur, onChange, libelle, aide }) => (
  <div>
    <label htmlFor={id} className={classeLibelleAuth}>{libelle}</label>
    <input
      id={id} required autoFocus autoComplete="one-time-code" autoCapitalize="none" spellCheck="false" maxLength={20}
      className={classeChampAuth(false, 'tracking-widest text-center text-lg')}
      placeholder="123 456" value={valeur} onChange={(e) => onChange(e.target.value)}
    />
    {aide && <p className="mt-2 text-xs text-stone-500">{aide}</p>}
  </div>
);

const Erreur = ({ texte }) => (texte
  ? <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{texte}</p>
  : null);

const Bouton = ({ occupe, children }) => (
  <button type="submit" disabled={occupe} className={classeBoutonAuth}>
    {occupe ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : children}
  </button>
);

// Codes de secours : affichés une seule fois, à noter avant d'entrer.
export const ListeCodesSecours = ({ codes }) => (
  <ol className="grid grid-cols-2 gap-2 font-mono text-base bg-stone-50 border border-stone-200 rounded-2xl p-4" aria-label="Codes de secours">
    {codes.map((c) => <li key={c} className="text-center tracking-wider">{c}</li>)}
  </ol>
);

// Admin équipé : code de l'application ou code de secours.
const SaisieCode = ({ jeton, onSession, onRetour }) => {
  const [code, setCode] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');

  const valider = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    try {
      onSession(await authService.verifier2fa({ jeton_2fa: jeton, code }, { silencieux: true }));
    } catch (err) {
      if (jetonPerdu(err)) return onRetour(messageErreur(err));
      setErreur(messageErreur(err, 'Vérification impossible pour le moment. Réessayez.'));
      setCode('');
    } finally {
      setOccupe(false);
    }
    return undefined;
  };

  return (
    <form className="space-y-4" onSubmit={valider}>
      <ChampCode
        id="code-2fa" valeur={code} onChange={setCode} libelle="Code de votre application"
        aide="Ouvrez votre application d'authentification et tapez le code à 6 chiffres de ConakryMarket. Téléphone perdu ? Tapez un de vos codes de secours."
      />
      <Erreur texte={erreur} />
      <Bouton occupe={occupe}>Vérifier</Bouton>
    </form>
  );
};

// Admin sans 2FA : QR code, premier code, puis codes de secours.
const Activation = ({ jeton, onSession, onRetour }) => {
  const [prep, setPrep] = useState(null); // { qr, cle }
  const [code, setCode] = useState('');
  const [session, setSession] = useState(null); // réponse d'activation, ouverte après « J'ai noté mes codes »
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const demande = useRef(false);

  useEffect(() => {
    if (demande.current) return;
    demande.current = true;
    authService.preparer2fa({ jeton_2fa: jeton }, { silencieux: true })
      .then(setPrep)
      .catch((err) => (jetonPerdu(err) ? onRetour(messageErreur(err)) : setErreur(messageErreur(err, 'Préparation impossible. Reconnectez-vous.'))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activer = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    try {
      setSession(await authService.activer2fa({ jeton_2fa: jeton, code }, { silencieux: true }));
    } catch (err) {
      if (jetonPerdu(err)) return onRetour(messageErreur(err));
      setErreur(messageErreur(err, 'Activation impossible pour le moment. Réessayez.'));
      setCode('');
    } finally {
      setOccupe(false);
    }
    return undefined;
  };

  if (session) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-stone-600">
          Double authentification activée. Notez ces <strong>codes de secours</strong> sur papier et gardez-les en lieu sûr :
          chacun permet d'entrer une fois si vous perdez votre téléphone. Ils ne seront plus affichés.
        </p>
        <ListeCodesSecours codes={session.codes_secours} />
        <button type="button" className={classeBoutonAuth} onClick={() => onSession(session)}>J'ai noté mes codes</button>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={activer}>
      <ol className="list-decimal pl-5 text-sm text-stone-600 space-y-1">
        <li>Installez une application d'authentification (Google Authenticator, Microsoft Authenticator…).</li>
        <li>Dans l'application, ajoutez un compte en scannant ce QR code.</li>
        <li>Tapez le code à 6 chiffres qu'elle affiche.</li>
      </ol>
      {prep ? (
        <div className="text-center space-y-2">
          <img src={prep.qr} alt="QR code à scanner avec votre application d'authentification" className="mx-auto w-48 h-48 rounded-xl border border-stone-200" />
          <p className="text-xs text-stone-500">Impossible de scanner ? Saisissez cette clé dans l'application :</p>
          <p className="font-mono text-sm break-all select-all bg-stone-50 rounded-lg px-3 py-2" aria-label="Clé à saisir">{prep.cle}</p>
        </div>
      ) : (
        !erreur && <p className="text-center text-sm text-stone-500">Préparation du QR code…</p>
      )}
      <ChampCode id="code-activation" valeur={code} onChange={setCode} libelle="Code affiché par l'application" />
      <Erreur texte={erreur} />
      <Bouton occupe={occupe || !prep}>Activer</Bouton>
    </form>
  );
};

// Deuxième étape de la connexion d'un admin (2FA obligatoire).
const EtapeDeuxFacteurs = ({ etape, onSession, onRetour }) => {
  const configurer = etape.deux_facteurs === 'a_configurer';
  return (
    <CadreAuth
      titre={configurer ? 'Activez la double authentification' : 'Vérification en deux étapes'}
      sousTitre={configurer
        ? "Obligatoire pour l'administration : en plus du mot de passe, un code de votre téléphone sera demandé."
        : 'Votre compte est protégé par la double authentification.'}
    >
      <div className="flex justify-center mb-4 text-primary"><FiShield size={36} aria-hidden="true" /></div>
      {configurer
        ? <Activation jeton={etape.jeton_2fa} onSession={onSession} onRetour={onRetour} />
        : <SaisieCode jeton={etape.jeton_2fa} onSession={onSession} onRetour={onRetour} />}
      <p className="mt-6 text-center text-sm">
        <button type="button" onClick={() => onRetour('')} className="font-semibold text-stone-500 hover:text-primary">
          Revenir à la connexion
        </button>
      </p>
    </CadreAuth>
  );
};

export default EtapeDeuxFacteurs;
