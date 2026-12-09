import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiPackage, FiStar, FiEyeOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { listerProduits, listerCategories, supprimerProduit } from '../../services/marchand';
import { formatPrice } from '../../utils/formatPrice';
import { imageOptimisee } from '../../utils/imageCloudinary';

const PAR_PAGE = 20;
const CHAMPS_FILTRES = ['q', 'categorie_id', 'actif'];
const INFOBULLE_LIMITE = "Ce produit n'est pas visible par vos clients : votre formule limite le nombre de produits affichés. Passez à une formule supérieure.";

// Filtres et page vivent dans l'URL : ?q=&categorie_id=&actif=&page=
const Produits = () => {
  const [params, setParams] = useSearchParams();
  const [resultat, setResultat] = useState(null);
  const [categories, setCategories] = useState([]);
  const [erreur, setErreur] = useState(false);
  const [recherche, setRecherche] = useState(params.get('q') || '');
  const [rechargement, setRechargement] = useState(0);

  const filtres = Object.fromEntries(CHAMPS_FILTRES.filter((c) => params.get(c)).map((c) => [c, params.get(c)]));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const cle = params.toString();

  const appliquer = (nouveaux, nouvellePage = 1, options) => {
    const p = new URLSearchParams();
    for (const c of CHAMPS_FILTRES) if (nouveaux[c]) p.set(c, nouveaux[c]);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p, options);
  };

  useEffect(() => {
    listerCategories().then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let annule = false;
    setErreur(false);
    listerProduits({ ...filtres, page, par_page: PAR_PAGE })
      .then((d) => {
        if (annule) return;
        // Dernier produit de la page supprimé : on recule d'une page plutôt que d'afficher une page vide.
        if (d.produits.length === 0 && page > 1) appliquer(filtres, page - 1, { replace: true });
        else setResultat(d);
      })
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, rechargement]);

  const supprimer = async (produit) => {
    if (!window.confirm(`Supprimer « ${produit.nom} » ? Cette action est définitive.`)) return;
    try {
      await supprimerProduit(produit.id);
      toast.success('Produit supprimé');
      setRechargement((n) => n + 1);
    } catch {
      // Toast global de l'intercepteur.
    }
  };

  const nomCategorie = (id) => categories.find((c) => c.id === id)?.nom;
  const produits = resultat?.produits || [];
  const nbPages = resultat ? Math.max(1, Math.ceil(resultat.total / resultat.par_page)) : 1;
  const filtre = Object.keys(filtres).length > 0;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Mes produits</h1>
          <p className="text-gray-500 mt-1">{resultat ? `${resultat.total} produit${resultat.total > 1 ? 's' : ''}` : 'Gérez votre catalogue'}</p>
        </div>
        <Link to="/dashboard/produits/nouveau" className="bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-primary/30 hover:-translate-y-0.5">
          <FiPlus /> Ajouter un produit
        </Link>
      </div>

      <div className="mb-6 flex flex-col lg:flex-row gap-3 lg:items-center">
        <form role="search" onSubmit={(e) => { e.preventDefault(); appliquer({ ...filtres, q: recherche.trim() }); }} className="relative w-full max-w-md">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search" aria-label="Rechercher un produit" value={recherche} onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher par nom..."
            className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-sm"
          />
        </form>
        <select aria-label="Filtrer par catégorie" value={filtres.categorie_id || ''} onChange={(e) => appliquer({ ...filtres, categorie_id: e.target.value })} className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm">
          <option value="">Toutes les catégories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
        <select aria-label="Filtrer par état" value={filtres.actif || ''} onChange={(e) => appliquer({ ...filtres, actif: e.target.value })} className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm">
          <option value="">Actifs et inactifs</option>
          <option value="true">Actifs</option>
          <option value="false">Inactifs</option>
        </select>
      </div>

      {erreur ? (
        <p role="alert" className="text-center text-red-600 py-16">Impossible de charger vos produits.</p>
      ) : !resultat ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>
      ) : produits.length === 0 ? (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-16 text-center">
          <FiPackage size={56} className="mx-auto text-gray-200 mb-4" />
          <h3 className="text-xl font-bold text-gray-700 mb-2">{filtre ? 'Aucun résultat' : 'Aucun produit'}</h3>
          <p className="text-gray-500 mb-6">{filtre ? 'Aucun produit ne correspond à ces filtres.' : "Vous n'avez pas encore ajouté de produit à votre catalogue."}</p>
          {!filtre && (
            <Link to="/dashboard/produits/nouveau" className="inline-flex items-center gap-2 bg-primary/10 text-primary px-6 py-3 rounded-xl font-bold hover:bg-primary hover:text-white transition-colors">
              <FiPlus /> Créer mon premier produit
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {produits.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden group hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
              <div className="relative h-44 bg-gray-100 overflow-hidden">
                {p.images?.[0] ? (
                  <img src={imageOptimisee(p.images[0], 400)} alt={p.nom} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center"><FiPackage size={40} className="text-gray-300" /></div>
                )}
                {nomCategorie(p.categorie_id) && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-white/90 backdrop-blur-sm text-gray-700 rounded-lg text-xs font-bold shadow-sm">{nomCategorie(p.categorie_id)}</span>
                )}
                <span className={`absolute top-3 right-3 px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm ${p.stock > 10 ? 'bg-green-500 text-white' : p.stock > 0 ? 'bg-orange-500 text-white' : 'bg-red-500 text-white'}`}>
                  {p.stock > 0 ? `${p.stock} en stock` : 'Rupture'}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-bold text-gray-800 text-sm line-clamp-1 mb-1">{p.nom}</h3>
                <div className="flex items-center gap-1 text-xs text-gray-400 mb-2">
                  <FiStar className="text-yellow-400 fill-yellow-400" size={12} />
                  <span>{Number(p.note_moyenne || 0).toFixed(1)}</span>
                </div>
                <p className="text-lg font-black text-primary">{formatPrice(p.prix)}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {!p.actif && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-xs font-semibold">Inactif</span>}
                  {!p.visible_en_vitrine && (
                    <span title={p.actif ? INFOBULLE_LIMITE : "Ce produit est inactif : il n'apparaît pas dans votre vitrine."} className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded-md text-xs font-semibold cursor-help">
                      <FiEyeOff size={12} /> Masqué en vitrine
                    </span>
                  )}
                </div>
              </div>
              <div className="px-4 pb-4 flex gap-2">
                <Link to={`/dashboard/produits/${p.id}`} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-blue-50 text-blue-600 rounded-xl text-sm font-bold hover:bg-blue-100 transition-colors">
                  <FiEdit2 size={14} /> Modifier
                </Link>
                <button type="button" onClick={() => supprimer(p)} className="flex items-center justify-center p-2.5 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors" aria-label={`Supprimer ${p.nom}`} title="Supprimer">
                  <FiTrash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {resultat && nbPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-8">
          <button type="button" disabled={page <= 1} onClick={() => appliquer(filtres, page - 1)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-sm font-semibold disabled:opacity-40">Précédent</button>
          <span className="text-sm text-gray-500">Page {page} sur {nbPages}</span>
          <button type="button" disabled={page >= nbPages} onClick={() => appliquer(filtres, page + 1)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-sm font-semibold disabled:opacity-40">Suivant</button>
        </nav>
      )}
    </div>
  );
};

export default Produits;
