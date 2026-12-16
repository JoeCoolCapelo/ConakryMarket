import React, { useEffect, useState } from 'react';
import { FiPercent, FiEdit2, FiTrash2, FiSlash } from 'react-icons/fi';
import toast from 'react-hot-toast';
import {
  listerPromotions, creerPromotion, modifierPromotion, arreterPromotion, supprimerPromotion, listerCategories, listerProduits,
} from '../../services/marchand';
import { erreursParChamp } from '../../utils/erreursChamps';
import BandeauPromo from '../../components/vitrine/BandeauPromo';

const SILENCIEUX = { silencieux: true };
const SEMAINE_MS = 7 * 24 * 60 * 60 * 1000;
const MESSAGE_CHEVAUCHEMENT = "Une autre promo est déjà prévue sur cette période. Arrêtez-la ou choisissez d'autres dates.";

const PORTEES = [
  { valeur: 'boutique', libelle: 'Toute la boutique' },
  { valeur: 'categorie', libelle: 'Une catégorie' },
  { valeur: 'produits', libelle: 'Des produits choisis' },
];
const GROUPES = [
  { etat: 'en_cours', titre: 'En cours' },
  { etat: 'programmee', titre: 'Programmées' },
  { etat: 'terminee', titre: 'Terminées' },
];

const FORMULAIRE_VIDE = { titre: '', pourcentage: 10, portee: 'boutique', categorie_id: '', produit_ids: [], debut: '', fin: '' };

const classeChamp = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';

// ISO (UTC) → valeur d'un champ datetime-local (heure locale du navigateur).
const versChampLocal = (iso) => {
  const d = new Date(iso);
  const decale = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return decale.toISOString().slice(0, 16);
};
const versIso = (local) => {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const dateHeure = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

const libellePortee = (p) => {
  if (p.portee === 'categorie') return p.categorie ? `Catégorie ${p.categorie.nom}` : 'Catégorie supprimée';
  if (p.portee === 'produits') return `${p.produit_ids.length} produit${p.produit_ids.length > 1 ? 's' : ''}`;
  return 'Toute la boutique';
};

const Promotions = () => {
  const [promotions, setPromotions] = useState(null);
  const [categories, setCategories] = useState([]);
  const [produits, setProduits] = useState(null);
  const [form, setForm] = useState(FORMULAIRE_VIDE);
  const [edition, setEdition] = useState(null); // id de la promo modifiée
  const [erreurs, setErreurs] = useState({});
  const [alerte, setAlerte] = useState('');
  const [occupe, setOccupe] = useState(false);

  const charger = () => listerPromotions().then((d) => setPromotions(d.promotions || []));

  useEffect(() => {
    charger().catch(() => setAlerte('Impossible de charger les promotions.'));
  }, []);

  // Catégories et produits ne sont chargés que lorsque la portée en a besoin.
  useEffect(() => {
    if (form.portee === 'categorie' && categories.length === 0) {
      listerCategories().then((d) => setCategories(d.categories || [])).catch(() => setAlerte('Impossible de charger les catégories.'));
    }
    if (form.portee === 'produits' && produits === null) {
      listerProduits({ par_page: 100 }).then((d) => setProduits(d.produits || [])).catch(() => setAlerte('Impossible de charger les produits.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.portee]);

  const maj = (champ, valeur) => setForm((f) => ({ ...f, [champ]: valeur }));
  const pourcentage = (valeur) => maj('pourcentage', valeur === '' ? '' : Number(valeur));

  const basculerProduit = (id) => setForm((f) => ({
    ...f, produit_ids: f.produit_ids.includes(id) ? f.produit_ids.filter((x) => x !== id) : [...f.produit_ids, id],
  }));

  const reinitialiser = () => { setForm(FORMULAIRE_VIDE); setEdition(null); setErreurs({}); };

  const executer = async (action, echec) => {
    setOccupe(true);
    setAlerte('');
    setErreurs({});
    try {
      await action();
      return true;
    } catch (err) {
      const reponse = err?.response?.data;
      setErreurs(erreursParChamp(err));
      if (reponse?.code === 'PROMO_CHEVAUCHEMENT') setAlerte(MESSAGE_CHEVAUCHEMENT);
      else if (reponse?.code !== 'VALIDATION') setAlerte(reponse?.message || echec);
      return false;
    } finally {
      setOccupe(false);
    }
  };

  const corps = () => {
    const c = { titre: form.titre, pourcentage: form.pourcentage, portee: form.portee, fin: versIso(form.fin) };
    if (form.portee === 'categorie') c.categorie_id = form.categorie_id || null;
    if (form.portee === 'produits') c.produit_ids = form.produit_ids;
    if (form.debut) c.debut = versIso(form.debut);
    return c;
  };

  const envoyer = async (e) => {
    e.preventDefault();
    const ok = await executer(async () => {
      if (edition) await modifierPromotion(edition, corps(), SILENCIEUX);
      else await creerPromotion(corps(), SILENCIEUX);
      await charger();
    }, edition ? 'Modification impossible.' : 'Création impossible.');
    if (ok) {
      toast.success(edition ? 'Promo modifiée' : 'Promo créée');
      reinitialiser();
    }
  };

  const modifier = (p) => {
    setEdition(p.id);
    setErreurs({});
    setAlerte('');
    setForm({
      titre: p.titre, pourcentage: p.pourcentage, portee: p.portee, categorie_id: p.categorie?.id || '',
      produit_ids: p.produit_ids, debut: versChampLocal(p.debut), fin: versChampLocal(p.fin),
    });
  };

  const arreter = async (p) => {
    if (!window.confirm(`Arrêter la promo « ${p.titre} » ? Les prix normaux reviennent tout de suite.`)) return;
    const ok = await executer(async () => {
      await arreterPromotion(p.id, SILENCIEUX);
      await charger();
    }, 'Arrêt impossible.');
    if (ok) toast.success('Promo arrêtée');
  };

  const supprimer = async (p) => {
    if (!window.confirm(`Supprimer la promo « ${p.titre} » ? Cette action est définitive.`)) return;
    const ok = await executer(async () => {
      await supprimerPromotion(p.id, SILENCIEUX);
      await charger();
    }, 'Suppression impossible.');
    if (ok) {
      toast.success('Promo supprimée');
      if (edition === p.id) reinitialiser();
    }
  };

  const erreur = (champ) => erreurs[champ] && <p className="text-sm text-red-600 mt-1">{erreurs[champ]}</p>;

  const finApercu = versIso(form.fin);
  const apercu = {
    titre: form.titre.trim() || 'Titre de votre promo',
    pourcentage: Number(form.pourcentage) || 0,
    portee: form.portee,
    categorie: form.portee === 'categorie' ? categories.find((c) => c.id === form.categorie_id) || null : null,
    fin: finApercu || new Date(Date.now() + SEMAINE_MS).toISOString(),
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-accent-dark mb-2">Promotions</h1>
      <p className="text-gray-500 mb-8">Baissez vos prix pour une durée limitée : vos clients voient le bandeau sur l'accueil de votre boutique.</p>

      <form onSubmit={envoyer} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-4 mb-6">
        <h2 className="font-bold text-gray-800">{edition ? 'Modifier la promo' : 'Nouvelle promo'}</h2>

        <div>
          <label htmlFor="promo-titre" className="block text-sm font-semibold text-gray-700 mb-1">Titre de la promo</label>
          <input id="promo-titre" type="text" maxLength={60} value={form.titre} onChange={(e) => maj('titre', e.target.value)} className={classeChamp} placeholder="Ex. : Soldes de fin d'année" />
          {erreur('titre')}
        </div>

        <div>
          <label htmlFor="promo-pourcentage" className="block text-sm font-semibold text-gray-700 mb-1">Pourcentage</label>
          <div className="flex items-center gap-3">
            <input
              aria-label="Curseur du pourcentage" type="range" min={5} max={90} step={1} className="flex-1 accent-primary"
              value={form.pourcentage === '' ? 5 : form.pourcentage} onChange={(e) => pourcentage(e.target.value)}
            />
            <input id="promo-pourcentage" type="number" min={5} max={90} step={1} value={form.pourcentage} onChange={(e) => pourcentage(e.target.value)} className={`${classeChamp} !w-24`} />
            <span className="text-gray-500">%</span>
          </div>
          {erreur('pourcentage')}
        </div>

        <div>
          <label htmlFor="promo-portee" className="block text-sm font-semibold text-gray-700 mb-1">Portée</label>
          <select id="promo-portee" value={form.portee} onChange={(e) => maj('portee', e.target.value)} className={classeChamp}>
            {PORTEES.map((p) => <option key={p.valeur} value={p.valeur}>{p.libelle}</option>)}
          </select>
        </div>

        {form.portee === 'categorie' && (
          <div>
            <label htmlFor="promo-categorie" className="block text-sm font-semibold text-gray-700 mb-1">Catégorie</label>
            <select id="promo-categorie" value={form.categorie_id} onChange={(e) => maj('categorie_id', e.target.value)} className={classeChamp}>
              <option value="">Choisir une catégorie</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
            {erreur('categorie_id')}
          </div>
        )}

        {form.portee === 'produits' && (
          <fieldset>
            <legend className="block text-sm font-semibold text-gray-700 mb-1">Produits en promo ({form.produit_ids.length} sur 50 maximum)</legend>
            {produits === null ? <p className="text-sm text-gray-500">Chargement…</p> : produits.length === 0 ? (
              <p className="text-sm text-gray-500">Vous n'avez pas encore de produit.</p>
            ) : (
              <ul className="max-h-56 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                {produits.map((p) => (
                  <li key={p.id}>
                    <label className="flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-gray-50">
                      <input type="checkbox" checked={form.produit_ids.includes(p.id)} onChange={() => basculerProduit(p.id)} />
                      <span>{p.nom}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {erreur('produit_ids')}
          </fieldset>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="promo-debut" className="block text-sm font-semibold text-gray-700 mb-1">{edition ? 'Début' : 'Début (vide = maintenant)'}</label>
            <input id="promo-debut" type="datetime-local" value={form.debut} onChange={(e) => maj('debut', e.target.value)} className={classeChamp} />
            {erreur('debut')}
          </div>
          <div>
            <label htmlFor="promo-fin" className="block text-sm font-semibold text-gray-700 mb-1">Fin</label>
            <input id="promo-fin" type="datetime-local" value={form.fin} onChange={(e) => maj('fin', e.target.value)} className={classeChamp} />
            {erreur('fin')}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-700 mb-1">Aperçu sur votre boutique</p>
          <div data-testid="apercu-bandeau" className="rounded-xl overflow-hidden">
            <BandeauPromo promotion={apercu} slug="" apercu />
          </div>
        </div>

        {alerte && <p role="alert" className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{alerte}</p>}

        <div className="flex gap-3">
          <button type="submit" disabled={occupe || !form.titre.trim() || !form.fin} className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60">
            {edition ? 'Enregistrer' : 'Créer la promo'}
          </button>
          {edition && <button type="button" onClick={reinitialiser} className="bg-gray-100 text-gray-700 px-5 py-2.5 rounded-xl font-bold hover:bg-gray-200">Annuler</button>}
        </div>
      </form>

      {promotions === null ? (
        <div className="text-center text-gray-500 py-12">Chargement…</div>
      ) : promotions.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center">
          <FiPercent size={48} className="mx-auto text-gray-200 mb-3" />
          <p className="text-gray-500">Aucune promo pour le moment.</p>
        </div>
      ) : (
        GROUPES.map(({ etat, titre }) => {
          const groupe = promotions.filter((p) => p.etat === etat);
          if (groupe.length === 0) return null;
          return (
            <section key={etat} className="mb-6">
              <h2 className="font-bold text-gray-800 mb-2">{titre}</h2>
              <ul className="bg-white rounded-2xl shadow-sm border border-gray-100 divide-y divide-gray-100">
                {groupe.map((p) => (
                  <li key={p.id} className="p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-800 truncate">{p.titre} <span className="text-red-600">-{p.pourcentage} %</span></p>
                      <p className="text-xs text-gray-500">{libellePortee(p)} · du {dateHeure(p.debut)} au {dateHeure(p.fin)}</p>
                    </div>
                    {etat === 'programmee' && (
                      <button type="button" aria-label={`Modifier la promo ${p.titre}`} disabled={occupe} onClick={() => modifier(p)} className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"><FiEdit2 /></button>
                    )}
                    {etat !== 'terminee' && (
                      <button type="button" aria-label={`Arrêter la promo ${p.titre}`} disabled={occupe} onClick={() => arreter(p)} className="p-2 bg-yellow-50 text-yellow-700 rounded-lg hover:bg-yellow-100"><FiSlash /></button>
                    )}
                    {etat === 'programmee' && (
                      <button type="button" aria-label={`Supprimer la promo ${p.titre}`} disabled={occupe} onClick={() => supprimer(p)} className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100"><FiTrash2 /></button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
};

export default Promotions;
