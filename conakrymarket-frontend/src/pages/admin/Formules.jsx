import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiLayers } from 'react-icons/fi';
import { listerFormules, creerFormule, modifierFormule } from '../../services/admin';
import { formatPrice } from '../../utils/formatPrice';
import { erreursParChamp } from '../../utils/erreursChamps';
import { Alerte, BOUTON, BOUTON_SECONDAIRE, CHAMP, Chargement, SILENCIEUX, texteErreur } from '../../components/admin/commun';

const VIDE = { nom: '', prix_mensuel: '', prix_annuel: '', max_produits: '', retirer_mention: false, domaine_perso: false, actif: true, ordre: '0', promo_pourcentage: '', promo_libelle: '', promo_debut: '', promo_fin: '' };

// ISO (UTC) → valeur d'un champ datetime-local (heure locale du navigateur).
const versChampLocal = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const versIso = (local) => {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

// Etat d'une promo d'après ses dates : programmée, en cours ou terminée.
const etatPromo = (promo, maintenant = Date.now()) => {
  if (new Date(promo.debut).getTime() > maintenant) return 'programmée';
  if (new Date(promo.fin).getTime() <= maintenant) return 'terminée';
  return 'en cours';
};

const dateHeure = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

const versFormulaire = (f) => ({
  nom: f.nom, prix_mensuel: String(f.prix_mensuel), prix_annuel: String(f.prix_annuel),
  max_produits: f.max_produits === null ? '' : String(f.max_produits),
  retirer_mention: f.retirer_mention, domaine_perso: f.domaine_perso, actif: f.actif, ordre: String(f.ordre),
  promo_pourcentage: f.promo ? String(f.promo.pourcentage) : '', promo_libelle: f.promo?.libelle || '',
  promo_debut: f.promo ? versChampLocal(f.promo.debut) : '', promo_fin: f.promo ? versChampLocal(f.promo.fin) : '',
});

// Prix vide : champ omis (le serveur répond 400) ; ordre vide : 0 ; max_produits vide : illimité (null).
// Promo : envoyée seulement si un pourcentage est saisi (sinon la promo existante reste telle quelle).
const versPromo = (f) => (f.promo_pourcentage.trim() === '' ? undefined : {
  pourcentage: Number(f.promo_pourcentage), libelle: f.promo_libelle.trim(),
  debut: versIso(f.promo_debut), fin: versIso(f.promo_fin),
});

const versCorps = (f) => ({
  nom: f.nom.trim(),
  prix_mensuel: f.prix_mensuel.trim() === '' ? undefined : Number(f.prix_mensuel),
  prix_annuel: f.prix_annuel.trim() === '' ? undefined : Number(f.prix_annuel),
  max_produits: f.max_produits.trim() === '' ? null : Number(f.max_produits),
  retirer_mention: f.retirer_mention,
  domaine_perso: f.domaine_perso,
  actif: f.actif,
  ordre: f.ordre.trim() === '' ? 0 : Number(f.ordre),
  ...(versPromo(f) ? { promo: versPromo(f) } : {}),
});

const Formulaire = ({ formule, onTermine, onAnnuler }) => {
  const [valeurs, setValeurs] = useState(formule ? versFormulaire(formule) : VIDE);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [champs, setChamps] = useState({});
  const retirerPromo = async () => {
    if (!window.confirm(`Retirer la promo de la formule ${formule.nom} ? Les prix normaux s'appliqueront immédiatement.`)) return;
    setOccupe(true);
    setErreur('');
    try {
      await modifierFormule(formule.id, { promo: null }, SILENCIEUX);
      toast.success('Promo retirée');
      await onTermine();
    } catch (err) {
      setErreur(texteErreur(err, 'Retrait impossible.'));
      setOccupe(false);
    }
  };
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
      {formule && (
        <fieldset className="border border-gray-200 rounded-xl p-4 space-y-4">
          <legend className="px-2 text-sm font-bold text-accent-dark">Promotion</legend>
          <p className="text-sm text-gray-600">
            {formule.promo
              ? `Promo ${etatPromo(formule.promo)} : -${formule.promo.pourcentage} %, du ${dateHeure(formule.promo.debut)} au ${dateHeure(formule.promo.fin)}.`
              : 'Aucune promotion'}
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="formule-promo_pourcentage" className="block text-sm font-bold text-gray-700 mb-1">Réduction (%)</label>
              <input id="formule-promo_pourcentage" type="number" min={5} max={90} value={valeurs.promo_pourcentage} onChange={maj('promo_pourcentage')} className={CHAMP} />
              {champs.promo && <p className="text-sm text-red-600 mt-1">{champs.promo}</p>}
              {champs['promo.pourcentage'] && <p className="text-sm text-red-600 mt-1">{champs['promo.pourcentage']}</p>}
            </div>
            <div>
              <label htmlFor="formule-promo_libelle" className="block text-sm font-bold text-gray-700 mb-1">Libellé de la promo</label>
              <input id="formule-promo_libelle" type="text" maxLength={40} value={valeurs.promo_libelle} onChange={maj('promo_libelle')} className={CHAMP} placeholder="Offre de lancement" />
              {champs['promo.libelle'] && <p className="text-sm text-red-600 mt-1">{champs['promo.libelle']}</p>}
            </div>
            <div>
              <label htmlFor="formule-promo_debut" className="block text-sm font-bold text-gray-700 mb-1">Début de la promo</label>
              <input id="formule-promo_debut" type="datetime-local" value={valeurs.promo_debut} onChange={maj('promo_debut')} className={CHAMP} />
              {champs['promo.debut'] && <p className="text-sm text-red-600 mt-1">{champs['promo.debut']}</p>}
            </div>
            <div>
              <label htmlFor="formule-promo_fin" className="block text-sm font-bold text-gray-700 mb-1">Fin de la promo</label>
              <input id="formule-promo_fin" type="datetime-local" value={valeurs.promo_fin} onChange={maj('promo_fin')} className={CHAMP} />
              {champs['promo.fin'] && <p className="text-sm text-red-600 mt-1">{champs['promo.fin']}</p>}
            </div>
          </div>
          <p className="text-xs text-gray-500">De 5 à 90 %, pendant 90 jours au plus. Valable pour tous les marchands.</p>
          {formule.promo && <button type="button" onClick={retirerPromo} disabled={occupe} className={BOUTON_SECONDAIRE}>Retirer la promo</button>}
        </fieldset>
      )}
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
                <th className="px-4 py-3">Nom</th><th className="px-4 py-3">Mensuel</th><th className="px-4 py-3">Annuel</th><th className="px-4 py-3">Promo</th>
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
                  <td className="px-4 py-3 text-xs text-gray-600">{f.promo ? `-${f.promo.pourcentage} % · ${etatPromo(f.promo)}` : '—'}</td>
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
