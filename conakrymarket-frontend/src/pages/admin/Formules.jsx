import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiLayers } from 'react-icons/fi';
import { listerFormules, creerFormule, modifierFormule } from '../../services/admin';
import { formatPrice } from '../../utils/formatPrice';
import { erreursParChamp } from '../../utils/erreursChamps';
import { Alerte, BOUTON, BOUTON_SECONDAIRE, CHAMP, Chargement, SILENCIEUX, texteErreur } from '../../components/admin/commun';

const VIDE = { nom: '', prix_mensuel: '', prix_annuel: '', max_produits: '', retirer_mention: false, domaine_perso: false, actif: true, ordre: '0' };

const versFormulaire = (f) => ({
  nom: f.nom, prix_mensuel: String(f.prix_mensuel), prix_annuel: String(f.prix_annuel),
  max_produits: f.max_produits === null ? '' : String(f.max_produits),
  retirer_mention: f.retirer_mention, domaine_perso: f.domaine_perso, actif: f.actif, ordre: String(f.ordre),
});

// Prix vide : champ omis (le serveur répond 400) ; ordre vide : 0 ; max_produits vide : illimité (null).
const versCorps = (f) => ({
  nom: f.nom.trim(),
  prix_mensuel: f.prix_mensuel.trim() === '' ? undefined : Number(f.prix_mensuel),
  prix_annuel: f.prix_annuel.trim() === '' ? undefined : Number(f.prix_annuel),
  max_produits: f.max_produits.trim() === '' ? null : Number(f.max_produits),
  retirer_mention: f.retirer_mention,
  domaine_perso: f.domaine_perso,
  actif: f.actif,
  ordre: f.ordre.trim() === '' ? 0 : Number(f.ordre),
});

const Formulaire = ({ formule, onTermine, onAnnuler }) => {
  const [valeurs, setValeurs] = useState(formule ? versFormulaire(formule) : VIDE);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [champs, setChamps] = useState({});
  const maj = (nom) => (e) => setValeurs((v) => ({ ...v, [nom]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const soumettre = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    setChamps({});
    try {
      const corps = versCorps(valeurs);
      if (formule) await modifierFormule(formule.id, corps, SILENCIEUX);
      else await creerFormule(corps, SILENCIEUX);
      toast.success(formule ? 'Formule modifiée' : 'Formule créée');
      await onTermine();
    } catch (err) {
      setErreur(texteErreur(err, 'Enregistrement impossible.'));
      setChamps(erreursParChamp(err));
      setOccupe(false);
    }
  };

  const champ = (nom, libelle, props = {}, aide) => (
    <div>
      <label htmlFor={`formule-${nom}`} className="block text-sm font-bold text-gray-700 mb-1">{libelle}</label>
      <input id={`formule-${nom}`} value={valeurs[nom]} onChange={maj(nom)} className={CHAMP} {...props} />
      {champs[nom] ? <p className="text-sm text-red-600 mt-1">{champs[nom]}</p> : aide && <p className="text-xs text-gray-500 mt-1">{aide}</p>}
    </div>
  );
  const case_ = (nom, libelle) => (
    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
      <input type="checkbox" checked={valeurs[nom]} onChange={maj(nom)} className="h-4 w-4 accent-primary" /> {libelle}
    </label>
  );

  return (
    <form onSubmit={soumettre} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6 space-y-4">
      <h2 className="text-lg font-bold text-accent-dark">{formule ? `Modifier la formule ${formule.nom}` : 'Nouvelle formule'}</h2>
      <Alerte texte={erreur} />
      <div className="grid md:grid-cols-2 gap-4">
        {champ('nom', 'Nom', { type: 'text', required: true, minLength: 2, maxLength: 40 })}
        {champ('ordre', 'Ordre', { type: 'number', min: 0, max: 1000 }, 'Position dans les listes (0 en premier).')}
        {champ('prix_mensuel', 'Prix mensuel (GNF)', { type: 'number', min: 0, required: true })}
        {champ('prix_annuel', 'Prix annuel (GNF)', { type: 'number', min: 0, required: true })}
        {champ('max_produits', 'Nombre maximum de produits', { type: 'number', min: 1 }, 'Laissez vide pour un nombre illimité.')}
      </div>
      <div className="flex flex-wrap gap-6">
        {case_('retirer_mention', 'Retirer la mention ConakryMarket')}
        {case_('domaine_perso', 'Domaine personnalisé')}
        {case_('actif', 'Formule active')}
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={occupe} className={BOUTON}>Enregistrer</button>
        <button type="button" onClick={onAnnuler} disabled={occupe} className={BOUTON_SECONDAIRE}>Annuler</button>
      </div>
    </form>
  );
};

const Formules = () => {
  const [formules, setFormules] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [edition, setEdition] = useState(null); // null | 'nouvelle' | formule

  const charger = useCallback(() => listerFormules().then((d) => { setFormules(d.formules); setErreur(false); }).catch(() => setErreur(true)), []);
  useEffect(() => { charger(); }, [charger]);

  const termine = async () => { setEdition(null); await charger(); };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiLayers size={24} /></div>
        <div className="flex-1">
          <h1 className="text-3xl font-black text-accent-dark">Formules</h1>
          <p className="text-gray-500 mt-0.5 text-sm">Les formules d'abonnement proposées aux marchands.</p>
        </div>
        {!edition && <button type="button" onClick={() => setEdition('nouvelle')} className={BOUTON}>Nouvelle formule</button>}
      </div>

      {edition && <Formulaire key={edition === 'nouvelle' ? 'nouvelle' : edition.id} formule={edition === 'nouvelle' ? null : edition} onTermine={termine} onAnnuler={() => setEdition(null)} />}

      {erreur ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les formules.</p>
      ) : !formules ? (
        <Chargement />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-4 py-3">Nom</th><th className="px-4 py-3">Mensuel</th><th className="px-4 py-3">Annuel</th>
                <th className="px-4 py-3">Produits max.</th><th className="px-4 py-3">Options</th><th className="px-4 py-3">Ordre</th>
                <th className="px-4 py-3">Boutiques</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {formules.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-bold text-gray-900">{f.nom}</td>
                  <td className="px-4 py-3">{formatPrice(f.prix_mensuel)}</td>
                  <td className="px-4 py-3">{formatPrice(f.prix_annuel)}</td>
                  <td className="px-4 py-3">{f.max_produits === null ? 'Illimité' : f.max_produits}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{[f.retirer_mention && 'Sans mention', f.domaine_perso && 'Domaine perso'].filter(Boolean).join(', ') || '—'}</td>
                  <td className="px-4 py-3">{f.ordre}</td>
                  <td className="px-4 py-3">{f.nb_boutiques}</td>
                  <td className="px-4 py-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${f.actif ? 'bg-green-100 text-green-800 border-green-200' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>{f.actif ? 'Active' : 'Inactive'}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" aria-label={`Modifier ${f.nom}`} onClick={() => setEdition(f)} className="text-primary font-semibold hover:underline">Modifier</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Formules;
