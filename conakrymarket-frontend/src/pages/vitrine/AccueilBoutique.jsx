import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import { useBoutique } from '../../hooks/useBoutique';
import { categories as chargerCategories, produits as chargerProduits } from '../../services/vitrine';
import { imageOptimisee } from '../../utils/imageCloudinary';

const Rangee = ({ titre, produits, lien }) =>
  produits.length > 0 && (
    <section className="max-w-7xl mx-auto px-4 mt-12">
      <div className="flex items-end justify-between mb-6">
        <h2 className="text-2xl font-black text-accent-dark">{titre}</h2>
        {lien && <Link to={lien} className="text-sm font-semibold text-boutique hover:underline">Tout voir</Link>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {produits.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );

const AccueilBoutique = () => {
  const { slug } = useParams();
  const { boutique } = useBoutique();
  const [cats, setCats] = useState([]);
  const [misEnAvant, setMisEnAvant] = useState([]);
  const [nouveautes, setNouveautes] = useState([]);

  useEffect(() => {
    let annule = false;
    const garder = (setter, cle) => (d) => !annule && setter(d[cle] || []);
    chargerCategories(slug).then(garder(setCats, 'categories')).catch(() => {});
    chargerProduits(slug, { mis_en_avant: true, par_page: 8 }).then(garder(setMisEnAvant, 'produits')).catch(() => {});
    chargerProduits(slug, { tri: 'recent', par_page: 8 }).then(garder(setNouveautes, 'produits')).catch(() => {});
    return () => { annule = true; };
  }, [slug]);

  return (
    <div>
      <section
        className={`relative text-white ${boutique.banniere_url ? '' : 'bg-boutique'}`}
        style={boutique.banniere_url ? { backgroundImage: `url(${imageOptimisee(boutique.banniere_url, 1600)})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
      >
        <div className={`${boutique.banniere_url ? 'bg-black/45' : ''}`}>
          <div className="max-w-7xl mx-auto px-4 py-16 md:py-24">
            <h1 className="text-4xl md:text-5xl font-black mb-3">{boutique.nom}</h1>
            {boutique.description && <p className="text-lg max-w-2xl opacity-95">{boutique.description}</p>}
            <Link to={`/b/${slug}/produits`} className="inline-block mt-6 bg-white text-accent-dark font-bold px-6 py-3 rounded-xl hover:bg-gray-100 transition-colors">
              Voir les produits
            </Link>
          </div>
        </div>
      </section>

      {cats.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 mt-12">
          <h2 className="text-2xl font-black text-accent-dark mb-6">Catégories</h2>
          <div className="flex flex-wrap gap-3">
            {cats.filter((c) => c.nb_produits > 0).map((c) => (
              <Link
                key={c.id}
                to={`/b/${slug}/produits?categorie=${encodeURIComponent(c.slug)}`}
                className="px-5 py-2.5 bg-white border border-gray-200 rounded-full text-sm font-semibold text-gray-700 hover:border-boutique hover:text-boutique transition-colors"
              >
                {c.nom} <span className="text-gray-400">({c.nb_produits})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Rangee titre="Produits mis en avant" produits={misEnAvant} />
      <Rangee titre="Nouveautés" produits={nouveautes} lien={`/b/${slug}/produits`} />
    </div>
  );
};

export default AccueilBoutique;
