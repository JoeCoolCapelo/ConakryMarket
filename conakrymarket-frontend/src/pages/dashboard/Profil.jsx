import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { erreursParChamp } from '../../utils/erreursChamps';
import ChampTelephone from '../../components/formulaires/ChampTelephone';

const CHAMP = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';
const BOUTON = 'bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60';

const texteErreur = (err, defaut) => {
  const data = err?.response?.data;
  return data?.code === 'VALIDATION' ? 'Certains champs sont invalides.' : data?.message || defaut;
};

const Profil = () => {
  const { utilisateur, modifierProfil, changerMotDePasse } = useAuth();
  const [profil, setProfil] = useState({ nom: utilisateur?.nom || '', telephone: utilisateur?.telephone || '' });
  const [mdp, setMdp] = useState({ actuel: '', nouveau: '' });
  const [etat, setEtat] = useState({}); // { profil|mdp: { erreur, champs } }
  const [occupe, setOccupe] = useState('');

  const executer = async (bloc, action, succes, echec) => {
    setOccupe(bloc);
    setEtat((e) => ({ ...e, [bloc]: {} }));
    try {
      await action();
      toast.success(succes);
      return true;
    } catch (err) {
      setEtat((e) => ({ ...e, [bloc]: { erreur: texteErreur(err, echec), champs: erreursParChamp(err) } }));
      return false;
    } finally {
      setOccupe('');
    }
  };

  const enregistrer = (e) => {
    e.preventDefault();
    return executer('profil', () => modifierProfil({ nom: profil.nom.trim(), telephone: profil.telephone.trim() }), 'Profil mis à jour', 'Enregistrement impossible.');
  };

  // Le nouveau jeton est stocké par useAuth : la session continue.
  const changer = async (e) => {
    e.preventDefault();
    const ok = await executer('mdp', () => changerMotDePasse({ actuel: mdp.actuel, nouveau: mdp.nouveau }), 'Mot de passe modifié', 'Changement impossible.');
    if (ok) setMdp({ actuel: '', nouveau: '' });
  };

  const erreurChamp = (bloc, champ) => etat[bloc]?.champs?.[champ];
  const alerte = (bloc) => (etat[bloc]?.erreur ? <p role="alert" className="mb-3 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{etat[bloc].erreur}</p> : null);

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-black text-accent-dark mb-2">Mon profil</h1>
      <p className="text-gray-500 mb-8">Vos informations personnelles et votre mot de passe.</p>

      <form onSubmit={enregistrer} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6 space-y-4">
        <h2 className="text-lg font-bold text-accent-dark">Informations</h2>
        {alerte('profil')}
        <div>
          <label htmlFor="profil-nom" className="block text-sm font-bold text-gray-700 mb-1">Nom</label>
          <input id="profil-nom" type="text" required minLength={2} value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} className={CHAMP} />
          {erreurChamp('profil', 'nom') && <p className="text-sm text-red-600 mt-1">{erreurChamp('profil', 'nom')}</p>}
        </div>
        <div>
          <label htmlFor="profil-email" className="block text-sm font-bold text-gray-700 mb-1">Email</label>
          <input id="profil-email" type="email" readOnly value={utilisateur?.email || ''} className={`${CHAMP} text-gray-500 cursor-not-allowed`} />
          <p className="text-xs text-gray-500 mt-1">L'adresse email ne peut pas être modifiée.</p>
        </div>
        <div>
          <label htmlFor="profil-telephone" className="block text-sm font-bold text-gray-700 mb-1">Téléphone</label>
          <ChampTelephone id="profil-telephone" required value={profil.telephone} onChange={(v) => setProfil({ ...profil, telephone: v })} className={CHAMP} />
          {erreurChamp('profil', 'telephone') && <p className="text-sm text-red-600 mt-1">{erreurChamp('profil', 'telephone')}</p>}
        </div>
        <button type="submit" disabled={occupe === 'profil'} className={BOUTON}>Enregistrer</button>
      </form>

      <form onSubmit={changer} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="text-lg font-bold text-accent-dark">Mot de passe</h2>
        {alerte('mdp')}
        <div>
          <label htmlFor="mdp-actuel" className="block text-sm font-bold text-gray-700 mb-1">Mot de passe actuel</label>
          <input id="mdp-actuel" type="password" autoComplete="current-password" required value={mdp.actuel} onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })} className={CHAMP} />
        </div>
        <div>
          <label htmlFor="mdp-nouveau" className="block text-sm font-bold text-gray-700 mb-1">Nouveau mot de passe</label>
          <input id="mdp-nouveau" type="password" autoComplete="new-password" required minLength={8} value={mdp.nouveau} onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })} className={CHAMP} />
          {erreurChamp('mdp', 'nouveau') ? <p className="text-sm text-red-600 mt-1">{erreurChamp('mdp', 'nouveau')}</p> : <p className="text-xs text-gray-500 mt-1">8 caractères au minimum.</p>}
        </div>
        <button type="submit" disabled={occupe === 'mdp'} className={BOUTON}>Changer le mot de passe</button>
      </form>
    </div>
  );
};

export default Profil;
