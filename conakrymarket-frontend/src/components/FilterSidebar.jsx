import React, { useEffect, useRef, useState } from 'react';
import { FiFilter, FiChevronDown, FiChevronUp, FiX, FiRefreshCw } from 'react-icons/fi';

// filters : { categorie (slug), prix_min, prix_max } ; categories : [{ id, nom, slug }] de la boutique.
const FilterSidebar = ({ filters, setFilters, categories = [], isOpen, setIsOpen }) => {
  const [isCatOpen, setIsCatOpen] = useState(true);
  const [isPriceOpen, setIsPriceOpen] = useState(true);

  const handleCategoryChange = (cat) => {
    const { categorie, ...autres } = filters;
    setFilters(categorie === cat ? autres : { ...filters, categorie: cat });
  };

  // Prix : saisie locale, appliquée après une pause (une requête et une entrée d'historique par frappe sinon).
  const [prix, setPrix] = useState({ prix_min: filters.prix_min || '', prix_max: filters.prix_max || '' });
  const minuteur = useRef(null);
  const dernierFiltres = useRef(filters);
  dernierFiltres.current = filters;

  // Resynchronise la saisie quand l'URL change (réinitialisation, retour arrière).
  useEffect(() => {
    setPrix({ prix_min: filters.prix_min || '', prix_max: filters.prix_max || '' });
  }, [filters.prix_min, filters.prix_max]);
  useEffect(() => () => clearTimeout(minuteur.current), []);

  const handlePriceChange = (e) => {
    const { name, value } = e.target;
    const suivant = { ...prix, [name]: value };
    setPrix(suivant);
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => {
      const { prix_min, prix_max, ...autres } = dernierFiltres.current;
      setFilters({ ...autres, ...(suivant.prix_min ? { prix_min: suivant.prix_min } : {}), ...(suivant.prix_max ? { prix_max: suivant.prix_max } : {}) }, { replace: true });
    }, 400);
  };

  const resetFilters = () => {
    clearTimeout(minuteur.current);
    setFilters({});
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-[45] lg:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-[50] w-72 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0 lg:shadow-none lg:w-full lg:bg-transparent lg:z-auto
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="h-full flex flex-col overflow-y-auto">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between lg:hidden">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FiFilter className="text-stone-700" /> Filtres
            </h2>
            <button onClick={() => setIsOpen(false)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-full">
              <FiX size={24} />
            </button>
          </div>

          <div className="p-5 lg:p-0 lg:pr-6 space-y-6">
            <div className="hidden lg:flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <FiFilter className="text-stone-700" /> Filtres
              </h2>
              {Object.keys(filters).length > 0 && (
                <button 
                  onClick={resetFilters} 
                  className="p-2 text-gray-500 hover:text-stone-900 hover:bg-stone-100 rounded-full transition-colors"
                  title="Réinitialiser les filtres"
                >
                  <FiRefreshCw size={18} />
                </button>
              )}
            </div>

            {/* Categories */}
            <div className="bg-white lg:rounded-2xl lg:border lg:border-gray-100 lg:p-5 lg:shadow-sm">
              <button 
                className="flex items-center justify-between w-full font-semibold text-gray-800 mb-3"
                onClick={() => setIsCatOpen(!isCatOpen)}
              >
                Catégories
                {isCatOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>
              {isCatOpen && (
                <div className="space-y-2 mt-2">
                  {categories.map(({ id, nom, slug }) => (
                    <label key={id} className="flex items-center gap-3 cursor-pointer group">
                      <div className="relative flex items-center">
                        <input 
                          type="checkbox" 
                          className="peer sr-only"
                          checked={filters.categorie === slug}
                          onChange={() => handleCategoryChange(slug)}
                        />
                        <div className="w-5 h-5 border-2 border-gray-300 rounded-full group-hover:border-stone-500 peer-checked:bg-boutique peer-checked:border-boutique transition-all"></div>
                        <div className="absolute w-2 h-2 bg-sur-boutique rounded-full left-[6px] pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity"></div>
                      </div>
                      <span className="text-gray-600 group-hover:text-gray-900 transition-colors">{nom}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Price */}
            <div className="bg-white lg:rounded-2xl lg:border lg:border-gray-100 lg:p-5 lg:shadow-sm">
              <button 
                className="flex items-center justify-between w-full font-semibold text-gray-800 mb-3"
                onClick={() => setIsPriceOpen(!isPriceOpen)}
              >
                Prix (GNF)
                {isPriceOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>
              {isPriceOpen && (
                <div className="grid grid-cols-2 gap-3 mt-2">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Min</label>
                    <input 
                      type="number" 
                      name="prix_min"
                      value={prix.prix_min}
                      onChange={handlePriceChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 transition-all"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Max</label>
                    <input 
                      type="number" 
                      name="prix_max"
                      value={prix.prix_max}
                      onChange={handlePriceChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 transition-all"
                      placeholder="Max"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="lg:hidden mt-auto pt-6">
              <button 
                onClick={() => setIsOpen(false)}
                className="w-full bg-boutique text-sur-boutique font-bold py-3 rounded-full transition-opacity hover:opacity-90"
              >
                Appliquer les filtres
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default FilterSidebar;
