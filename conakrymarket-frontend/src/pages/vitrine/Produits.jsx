import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { FiFilter, FiSearch } from 'react-icons/fi';
import ProductCard from '../../components/ProductCard';
import FilterSidebar from '../../components/FilterSidebar';
import { categories as chargerCategories, produits as chargerProduits } from '../../services/vitrine';

const CLES = ['categorie', 'q', 'prix_min', 'prix_max', 'promo'];

// Filtres et page vivent dans l'URL : ?categorie=&q=&prix_min=&prix_max=&page=
const Produits = () => {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [cats, setCats] = useState([]);
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [recherche, setRecherche] = useState(params.get('q') || '');

  const filters = Object.fromEntries(CLES.filter((c) => params.get(c)).map((c) => [c, params.get(c)]));
  const enPromo = params.get('promo') === '1';
  const qUrl = params.get('q') || '';
  // La barre de recherche suit l'URL (retour arrière, réinitialisation).
  useEffect(() => { setRecherche(qUrl); }, [qUrl]);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const cle = params.toString();

  const appliquer = (nouveaux, nouvellePage = 1, options) => {
    const p = new URLSearchParams();
    for (const c of CLES) if (nouveaux[c]) p.set(c, nouveaux[c]);
    if (nouvellePage > 1) p.set('page', String(nouvellePage));
    setParams(p, options);
  };

  useEffect(() => {
    chargerCategories(slug).then((d) => setCats(d.categories || [])).catch(() => {});
  }, [slug]);

  useEffect(() => {
    let annule = false;
    setErreur(false);
    const { promo, ...autresFiltres } = filters;
    const requete = { ...autresFiltres, page, ...(promo === '1' ? { promo: true } : {}) };
    chargerProduits(slug, requete)
      .then((d) => !annule && setResultat(d))
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, cle]);

  const soumettreRecherche = (e) => {
    e.preventDefault();
    const { q, ...autres } = filters;
    appliquer(recherche.trim() ? { ...autres, q: recherche.trim() } : autres);
  };

  const nbPages = resultat ? Math.max(1, Math.ceil(resultat.total / resultat.par_page)) : 1;

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900">{enPromo ? 'Produits en promo' : 'Produits'}</h1>
        <div className="flex gap-3">
          <form onSubmit={soumettreRecherche} role="search" className="relative flex-1 sm:w-72">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un produit"
              aria-label="Rechercher un produit"
              className="w-full bg-white border border-stone-200 rounded-full pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900"
            />
          </form>
          <button type="button" onClick={() => setFiltresOuverts(true)} className="lg:hidden flex items-center gap-2 px-4 py-2.5 bg-white border border-stone-200 rounded-full text-sm font-semibold">
            <FiFilter /> Filtres
          </button>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-4 lg:gap-8">
        <FilterSidebar
          filters={filters}
          setFilters={(f, options) => appliquer(f, 1, options)}
          categories={cats}
          isOpen={filtresOuverts}
          setIsOpen={setFiltresOuverts}
        />
        <div className="lg:col-span-3">
          {erreur && <p className="text-center text-red-600 py-12">Impossible de charger les produits. Veuillez réessayer.</p>}
          {!erreur && !resultat && <p className="text-center text-stone-500 py-12">Chargement…</p>}
          {!erreur && resultat && resultat.produits.length === 0 && (
            <p className="text-center text-gray-600 py-12">Aucun produit ne correspond à votre recherche.</p>
          )}
          {!erreur && resultat && resultat.produits.length > 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">{resultat.total} produit{resultat.total > 1 ? 's' : ''}</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
                {resultat.produits.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              {nbPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-10">
                  <button type="button" disabled={page <= 1} onClick={() => appliquer(filters, page - 1)} className="px-5 py-2 rounded-full border border-stone-200 bg-white text-sm font-semibold disabled:opacity-50">
                    Précédent
                  </button>
                  <span className="text-sm text-gray-600">Page {page} sur {nbPages}</span>
                  <button type="button" disabled={page >= nbPages} onClick={() => appliquer(filters, page + 1)} className="px-5 py-2 rounded-full border border-stone-200 bg-white text-sm font-semibold disabled:opacity-50">
                    Suivant
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Produits;
