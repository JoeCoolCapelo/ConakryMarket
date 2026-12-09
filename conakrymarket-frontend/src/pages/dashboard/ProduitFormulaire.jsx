import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiSave, FiArrowLeft, FiPlus, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { creerProduit, modifierProduit, lireProduit, listerCategories } from '../../services/marchand';
import { erreursParChamp } from '../../utils/erreursChamps';
import TeleverseurImage from '../../components/dashboard/TeleverseurImage';

const SILENCIEUX = { silencieux: true };
const MAX_IMAGES = 5;
const champ = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none';
const vide = { nom: '', description: '', prix: '', prix_barre: '', stock: '', categorie_id: '', actif: true, mis_en_avant: false };

const Erreur = ({ texte }) => (texte ? <p className="text-sm text-red-600 mt-1">{texte}</p> : null);

// Création (/dashboard/produits/nouveau) ou modification (/dashboard/produits/:id).
const ProduitFormulaire = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [valeurs, setValeurs] = useState(vide);
  const [caracteristiques, setCaracteristiques] = useState([]);
  const [images, setImages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [chargement, setChargement] = useState(!!id);
  const [envoi, setEnvoi] = useState(false);
  const [erreurs, setErreurs] = useState({});
  const [erreurGenerale, setErreurGenerale] = useState('');
  const [limite, setLimite] = useState('');

  useEffect(() => {
    listerCategories().then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return undefined;
    let annule = false;
    lireProduit(id)
      .then(({ produit: p }) => {
        if (annule) return;
        setValeurs({
          nom: p.nom, description: p.description ?? '', prix: String(p.prix), prix_barre: p.prix_barre == null ? '' : String(p.prix_barre),
          stock: String(p.stock), categorie_id: p.categorie_id ?? '', actif: p.actif, mis_en_avant: p.mis_en_avant,
        });
        setCaracteristiques(p.caracteristiques || []);
        setImages(p.images || []);
        setChargement(false);
      })
      .catch(() => {
        if (annule) return;
        setErreurGenerale('Produit introuvable.');
        setChargement(false);
      });
    return () => { annule = true; };
  }, [id]);

  const changer = (e) => {
    const { name, type, checked, value } = e.target;
    setValeurs((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }));
  };

  const majLigne = (i, cle, valeur) => setCaracteristiques((l) => l.map((c, j) => (j === i ? { ...c, [cle]: valeur } : c)));

  const soumettre = async (e) => {
    e.preventDefault();
    setErreurs({});
    setErreurGenerale('');
    setLimite('');
    const corps = {
      nom: valeurs.nom,
      description: valeurs.description,
      prix: valeurs.prix === '' ? undefined : Number(valeurs.prix),
      prix_barre: valeurs.prix_barre === '' ? null : Number(valeurs.prix_barre),
      stock: valeurs.stock === '' ? undefined : Number(valeurs.stock),
      categorie_id: valeurs.categorie_id || null,
      images,
      caracteristiques: caracteristiques
        .filter((c) => c.nom.trim() || c.valeur.trim())
        .map((c) => ({ nom: c.nom, valeur: c.valeur })),
      actif: valeurs.actif,
      mis_en_avant: valeurs.mis_en_avant,
    };
    setEnvoi(true);
    try {
      if (id) await modifierProduit(id, corps, SILENCIEUX);
      else await creerProduit(corps, SILENCIEUX);
      toast.success(id ? 'Produit mis à jour' : 'Produit créé');
      navigate('/dashboard/produits');
    } catch (err) {
      const data = err?.response?.data;
      if (data?.code === 'LIMITE_FORMULE') setLimite(data.message || 'Votre formule ne permet pas de créer plus de produits.');
      else if (data?.code === 'VALIDATION') setErreurs(erreursParChamp(err));
      else setErreurGenerale(data?.message || 'Une erreur est survenue, réessayez.');
    } finally {
      setEnvoi(false);
    }
  };

  if (chargement) return <div className="p-12 text-center text-gray-500">Chargement…</div>;

  return (
    <div className="max-w-4xl mx-auto">
      <button type="button" onClick={() => navigate('/dashboard/produits')} className="flex items-center gap-2 text-gray-500 hover:text-primary mb-6 font-medium">
        <FiArrowLeft /> Retour aux produits
      </button>

      <div className="bg-white rounded-3xl p-8 md:p-10 shadow-xl border border-gray-100">
        <h1 className="text-3xl font-black text-accent-dark mb-8">{id ? 'Modifier le produit' : 'Ajouter un produit'}</h1>

        {limite && (
          <div role="alert" className="mb-6 bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg text-sm text-yellow-800">
            {limite}{' '}
            <Link to="/dashboard/abonnement" className="font-bold underline">Voir les formules d'abonnement</Link>
          </div>
        )}
        {erreurGenerale && <p role="alert" className="mb-6 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{erreurGenerale}</p>}

        <form onSubmit={soumettre} className="space-y-6" noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="col-span-full">
              <label htmlFor="nom" className="block text-sm font-bold text-gray-700 mb-2">Nom du produit</label>
              <input id="nom" name="nom" type="text" required value={valeurs.nom} onChange={changer} className={champ} placeholder="Ex : Robe en wax" />
              <Erreur texte={erreurs.nom} />
            </div>

            <div className="col-span-full">
              <label htmlFor="description" className="block text-sm font-bold text-gray-700 mb-2">Description</label>
              <textarea id="description" name="description" rows={4} value={valeurs.description} onChange={changer} className={`${champ} resize-none`} placeholder="Décrivez votre produit..." />
              <Erreur texte={erreurs.description} />
            </div>

            <div>
              <label htmlFor="prix" className="block text-sm font-bold text-gray-700 mb-2">Prix (GNF)</label>
              <input id="prix" name="prix" type="number" min="0" required value={valeurs.prix} onChange={changer} className={champ} placeholder="100000" />
              <Erreur texte={erreurs.prix} />
            </div>

            <div>
              <label htmlFor="prix_barre" className="block text-sm font-bold text-gray-700 mb-2">Prix barré (GNF, facultatif)</label>
              <input id="prix_barre" name="prix_barre" type="number" min="0" value={valeurs.prix_barre} onChange={changer} className={champ} placeholder="120000" />
              <Erreur texte={erreurs.prix_barre} />
            </div>

            <div>
              <label htmlFor="stock" className="block text-sm font-bold text-gray-700 mb-2">Stock disponible</label>
              <input id="stock" name="stock" type="number" min="0" required value={valeurs.stock} onChange={changer} className={champ} placeholder="10" />
              <Erreur texte={erreurs.stock} />
            </div>

            <div>
              <label htmlFor="categorie_id" className="block text-sm font-bold text-gray-700 mb-2">Catégorie</label>
              <select id="categorie_id" name="categorie_id" value={valeurs.categorie_id} onChange={changer} className={`${champ} appearance-none`}>
                <option value="">Sans catégorie</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
              <Erreur texte={erreurs.categorie_id} />
            </div>

            <label className="flex items-center gap-3 text-sm font-semibold text-gray-700">
              <input type="checkbox" name="actif" checked={valeurs.actif} onChange={changer} className="h-5 w-5 accent-primary" />
              Produit actif (visible en vitrine)
            </label>
            <label className="flex items-center gap-3 text-sm font-semibold text-gray-700">
              <input type="checkbox" name="mis_en_avant" checked={valeurs.mis_en_avant} onChange={changer} className="h-5 w-5 accent-primary" />
              Mis en avant sur l'accueil de la boutique
            </label>
          </div>

          <div>
            <h2 className="text-xl font-bold text-accent-dark border-b border-gray-100 pb-2 mb-4">Caractéristiques</h2>
            <div className="space-y-3">
              {caracteristiques.map((c, i) => (
                <div key={i} className="flex flex-col sm:flex-row gap-2 sm:items-start">
                  <div className="flex-1">
                    <input aria-label={`Nom de la caractéristique ${i + 1}`} value={c.nom} onChange={(e) => majLigne(i, 'nom', e.target.value)} placeholder="Nom (ex : Taille)" maxLength={50} className={champ} />
                    <Erreur texte={erreurs[`caracteristiques.${i}.nom`]} />
                  </div>
                  <div className="flex-1">
                    <input aria-label={`Valeur de la caractéristique ${i + 1}`} value={c.valeur} onChange={(e) => majLigne(i, 'valeur', e.target.value)} placeholder="Valeur (ex : M)" maxLength={200} className={champ} />
                    <Erreur texte={erreurs[`caracteristiques.${i}.valeur`]} />
                  </div>
                  <button type="button" aria-label={`Retirer la caractéristique ${i + 1}`} onClick={() => setCaracteristiques((l) => l.filter((_, j) => j !== i))} className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-100"><FiTrash2 /></button>
                </div>
              ))}
            </div>
            <Erreur texte={erreurs.caracteristiques} />
            {caracteristiques.length < 30 && (
              <button type="button" onClick={() => setCaracteristiques((l) => [...l, { nom: '', valeur: '' }])} className="mt-3 inline-flex items-center gap-2 text-primary font-bold text-sm hover:underline">
                <FiPlus /> Ajouter une caractéristique
              </button>
            )}
          </div>

          <div>
            <h2 className="text-xl font-bold text-accent-dark border-b border-gray-100 pb-2 mb-4">Images du produit</h2>
            <TeleverseurImage images={images} onChange={setImages} max={MAX_IMAGES} erreur={erreurs.images} />
          </div>

          <button type="submit" disabled={envoi} className="w-full mt-6 bg-primary hover:bg-primary-dark text-white font-bold py-4 rounded-xl flex justify-center items-center gap-2 transition-all shadow-lg shadow-primary/30 disabled:opacity-70">
            {envoi ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><FiSave /> Enregistrer le produit</>}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ProduitFormulaire;
