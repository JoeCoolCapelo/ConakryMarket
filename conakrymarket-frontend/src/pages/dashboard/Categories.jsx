import React, { useEffect, useState } from 'react';
import { FiArrowUp, FiArrowDown, FiEdit2, FiTrash2, FiCheck, FiX, FiTag } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { listerCategories, creerCategorie, modifierCategorie, supprimerCategorie } from '../../services/marchand';
import { erreursParChamp } from '../../utils/erreursChamps';

const SILENCIEUX = { silencieux: true };
const message = (err, defaut) => err?.response?.data?.message || defaut;

const Categories = () => {
  const [categories, setCategories] = useState(null);
  const [nouveauNom, setNouveauNom] = useState('');
  const [erreurs, setErreurs] = useState({});
  const [alerte, setAlerte] = useState('');
  const [edition, setEdition] = useState(null); // { id, nom }
  const [occupe, setOccupe] = useState(false);

  const charger = () => listerCategories().then((d) => setCategories(d.categories || []));

  useEffect(() => {
    charger().catch(() => setAlerte('Impossible de charger les catégories.'));
  }, []);

  const executer = async (action, echec) => {
    setOccupe(true);
    setAlerte('');
    setErreurs({});
    try {
      await action();
      return true;
    } catch (err) {
      setErreurs(erreursParChamp(err));
      if (err?.response?.data?.code !== 'VALIDATION') setAlerte(message(err, echec));
      return false;
    } finally {
      setOccupe(false);
    }
  };

  const creer = async (e) => {
    e.preventDefault();
    const ok = await executer(async () => {
      await creerCategorie({ nom: nouveauNom, ordre: categories.length }, SILENCIEUX);
      await charger();
    }, 'Création impossible.');
    if (ok) {
      setNouveauNom('');
      toast.success('Catégorie créée');
    }
  };

  const renommer = async (e) => {
    e.preventDefault();
    const ok = await executer(async () => {
      await modifierCategorie(edition.id, { nom: edition.nom }, SILENCIEUX);
      await charger();
    }, 'Modification impossible.');
    if (ok) setEdition(null);
  };

  // L'ordre est renuméroté 0..n-1 ; seules les catégories dont l'ordre change sont modifiées.
  const deplacer = (index, sens) => {
    const cible = index + sens;
    if (cible < 0 || cible >= categories.length) return;
    const liste = [...categories];
    [liste[index], liste[cible]] = [liste[cible], liste[index]];
    return executer(async () => {
      await Promise.all(liste.map((c, i) => (c.ordre === i ? null : modifierCategorie(c.id, { ordre: i }, SILENCIEUX))));
      await charger();
    }, 'Réordonnancement impossible.');
  };

  const supprimer = async (categorie) => {
    if (!window.confirm(`Supprimer la catégorie « ${categorie.nom} » ?`)) return;
    const ok = await executer(async () => {
      await supprimerCategorie(categorie.id, SILENCIEUX);
      await charger();
    }, 'Suppression impossible.');
    if (ok) toast.success('Catégorie supprimée');
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-accent-dark mb-2">Catégories</h1>
      <p className="text-gray-500 mb-8">Classez vos produits pour aider vos clients à les trouver.</p>

      <form onSubmit={creer} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <label htmlFor="nouvelle-categorie" className="sr-only">Nom de la catégorie</label>
          <input
            id="nouvelle-categorie" type="text" value={nouveauNom} onChange={(e) => setNouveauNom(e.target.value)}
            placeholder="Nom de la nouvelle catégorie" maxLength={80}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          {erreurs.nom && !edition && <p className="text-sm text-red-600 mt-1">{erreurs.nom}</p>}
        </div>
        <button type="submit" disabled={occupe || !nouveauNom.trim() || categories === null} className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60">
          Ajouter
        </button>
      </form>

      {alerte && <p role="alert" className="mb-4 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{alerte}</p>}

      {categories === null ? (
        <div className="text-center text-gray-500 py-12">Chargement…</div>
      ) : categories.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center">
          <FiTag size={48} className="mx-auto text-gray-200 mb-3" />
          <p className="text-gray-500">Aucune catégorie pour le moment.</p>
        </div>
      ) : (
        <ul className="bg-white rounded-2xl shadow-sm border border-gray-100 divide-y divide-gray-100">
          {categories.map((c, i) => (
            <li key={c.id} className="p-4 flex items-center gap-3">
              {edition?.id === c.id ? (
                <form onSubmit={renommer} className="flex-1 flex items-center gap-2">
                  <input
                    aria-label="Nouveau nom" autoFocus value={edition.nom} maxLength={80}
                    onChange={(e) => setEdition({ ...edition, nom: e.target.value })}
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary"
                  />
                  <button type="submit" aria-label="Enregistrer" disabled={occupe || !edition.nom.trim()} className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100"><FiCheck /></button>
                  <button type="button" aria-label="Annuler" onClick={() => { setEdition(null); setErreurs({}); }} className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"><FiX /></button>
                  {erreurs.nom && <p className="text-sm text-red-600">{erreurs.nom}</p>}
                </form>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 truncate">{c.nom}</p>
                    <p className="text-xs text-gray-400">{c.nb_produits} produit{c.nb_produits > 1 ? 's' : ''}</p>
                  </div>
                  <button type="button" aria-label={`Monter ${c.nom}`} disabled={occupe || i === 0} onClick={() => deplacer(i, -1)} className="p-2 text-gray-500 hover:text-primary disabled:opacity-30"><FiArrowUp /></button>
                  <button type="button" aria-label={`Descendre ${c.nom}`} disabled={occupe || i === categories.length - 1} onClick={() => deplacer(i, 1)} className="p-2 text-gray-500 hover:text-primary disabled:opacity-30"><FiArrowDown /></button>
                  <button type="button" aria-label={`Renommer ${c.nom}`} onClick={() => { setEdition({ id: c.id, nom: c.nom }); setErreurs({}); }} className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"><FiEdit2 /></button>
                  <button type="button" aria-label={`Supprimer ${c.nom}`} disabled={occupe} onClick={() => supprimer(c)} className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100"><FiTrash2 /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Categories;
