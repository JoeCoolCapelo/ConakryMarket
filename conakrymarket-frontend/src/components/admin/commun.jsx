import React, { useState } from 'react';

export const SILENCIEUX = { silencieux: true };
export const CHAMP = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';
export const BOUTON = 'bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60';
export const BOUTON_SECONDAIRE = 'px-5 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 disabled:opacity-60';

export const texteErreur = (err, defaut) => {
  const data = err?.response?.data;
  return data?.code === 'VALIDATION' ? 'Certains champs sont invalides.' : data?.message || defaut;
};

export const Alerte = ({ texte }) => (texte ? <p role="alert" className="mb-4 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{texte}</p> : null);

export const Chargement = () => <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>;

export const STATUTS_BOUTIQUE = {
  essai: { libelle: 'Essai', classes: 'bg-blue-100 text-blue-800 border-blue-200' },
  active: { libelle: 'Active', classes: 'bg-green-100 text-green-800 border-green-200' },
  alerte: { libelle: 'Alerte', classes: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  suspendue: { libelle: 'Suspendue', classes: 'bg-orange-100 text-orange-800 border-orange-200' },
  bloquee: { libelle: 'Bloquée', classes: 'bg-red-100 text-red-800 border-red-200' },
};

export const StatutBoutique = ({ statut }) => {
  const { libelle, classes } = STATUTS_BOUTIQUE[statut] || { libelle: statut, classes: 'bg-gray-100 text-gray-800 border-gray-200' };
  return <span className={`px-3 py-1 rounded-full text-xs font-bold border ${classes}`}>{libelle}</span>;
};

// Fenêtre avec une zone de texte : obligatoire (3 à 500 caractères) ou facultative (500 au plus).
// `onConfirmer(texte)` est asynchrone ; s'il échoue, le message d'erreur reste dans la fenêtre.
export const FenetreSaisie = ({ titre, libelle, obligatoire, confirmer, danger, onConfirmer, onFermer }) => {
  const [texte, setTexte] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const longueur = texte.trim().length;
  const valide = obligatoire ? longueur >= 3 && longueur <= 500 : longueur <= 500;

  const soumettre = async (e) => {
    e.preventDefault();
    if (!valide || occupe) return;
    setOccupe(true);
    setErreur('');
    try {
      await onConfirmer(texte.trim());
    } catch (err) {
      setErreur(texteErreur(err, 'Action impossible.'));
      setOccupe(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form role="dialog" aria-modal="true" aria-label={titre} onSubmit={soumettre} className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-black text-accent-dark mb-4">{titre}</h2>
        <Alerte texte={erreur} />
        <label htmlFor="fenetre-saisie" className="block text-sm font-bold text-gray-700 mb-1">{libelle}</label>
        <textarea id="fenetre-saisie" rows={4} maxLength={500} value={texte} onChange={(e) => setTexte(e.target.value)} className={CHAMP} />
        <p className="text-xs text-gray-500 mt-1">{obligatoire ? '3 à 500 caractères.' : 'Facultatif, 500 caractères au plus.'}</p>
        <div className="flex justify-end gap-3 mt-5">
          <button type="button" onClick={onFermer} disabled={occupe} className={BOUTON_SECONDAIRE}>Annuler</button>
          <button type="submit" disabled={!valide || occupe} className={`${danger ? 'bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60' : BOUTON}`}>{confirmer}</button>
        </div>
      </form>
    </div>
  );
};
