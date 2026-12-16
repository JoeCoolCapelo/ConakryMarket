import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import TroisGestes from '../../components/vitrine/TroisGestes';
import DiaporamaAccueil from '../../components/vitrine/DiaporamaAccueil';
import BandeauPromo from '../../components/vitrine/BandeauPromo';
import InfosPratiques from '../../components/vitrine/InfosPratiques';
import { useBoutique } from '../../hooks/useBoutique';
import { categories as chargerCategories, produits as chargerProduits } from '../../services/vitrine';

// Photo affichée quand la boutique n'a pas encore de bannière : une cliente heureuse, bras ouverts, ses sacs à la main.
export const BANNIERE_PAR_DEFAUT = 'https://images.unsplash.com/photo-1758525223677-b718f428fc87?w=1600&q=80&fit=crop';

const Rangee = ({ titre, produits, lien }) =>
  produits.length > 0 && (
    <section className="max-w-7xl mx-auto px-4 mt-16">
      <div className="flex items-end justify-between mb-8">
        <h2 className="font-titre-vitrine text-3xl md:text-4xl text-stone-900">{titre}</h2>
        {lien && <Link to={lien} className="text-sm font-semibold text-stone-700 underline underline-offset-4 hover:text-stone-900">Tout voir</Link>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6">
        {produits.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );

const AccueilBoutique = () => {
  const { slug } = useParams();
  const { boutique, moyens_paiement, promotion } = useBoutique();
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

  const titre = boutique.titre_accueil || boutique.nom || '';
  const sousTitre = boutique.sous_titre_accueil || boutique.description || '';
  const photos = boutique.photos_accueil?.length ? boutique.photos_accueil
    : boutique.banniere_url ? [boutique.banniere_url] : [BANNIERE_PAR_DEFAUT];
  const categoriesVisibles = cats.filter((c) => c.nb_produits > 0);

  return (
    <div>
      <DiaporamaAccueil
        photos={photos} cadrage={boutique.cadrage_accueil} assombrissement={boutique.assombrissement_accueil}
        className="flex items-end min-h-[70vh] md:min-h-[520px]"
      >
        <div className="relative w-full max-w-7xl mx-auto px-4 pb-14 md:pb-16">
          <h1 className={`font-titre-vitrine leading-tight max-w-3xl line-clamp-4 ${titre.length > 80 ? 'text-3xl md:text-4xl' : 'text-4xl md:text-6xl'}`}>{titre}</h1>
          {sousTitre && <p className="mt-4 max-w-2xl text-base md:text-lg text-white/90 line-clamp-3 whitespace-pre-line">{sousTitre}</p>}
          <Link to={`/b/${slug}/produits`} className="inline-block mt-8 bg-white text-stone-900 font-semibold px-8 py-3 rounded-full hover:bg-stone-100 transition-colors">
            {boutique.texte_bouton_accueil || 'Voir la collection'}
          </Link>
        </div>
      </DiaporamaAccueil>

      <BandeauPromo promotion={promotion} slug={slug} />

      {categoriesVisibles.length > 0 && (
        <nav aria-label="Catégories" className="max-w-7xl mx-auto px-4 mt-10">
          <div className="flex gap-2 overflow-x-auto md:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categoriesVisibles.map((c) => (
              <Link
                key={c.id}
                to={`/b/${slug}/produits?categorie=${encodeURIComponent(c.slug)}`}
                className="shrink-0 px-4 py-1.5 border border-stone-300 rounded-full text-sm text-stone-700 hover:border-boutique hover:text-stone-900 transition-colors"
              >
                {c.nom}
              </Link>
            ))}
          </div>
        </nav>
      )}

      <Rangee titre="La sélection" produits={misEnAvant} />
      <Rangee titre="Nouveautés" produits={nouveautes} lien={`/b/${slug}/produits`} />

      <InfosPratiques horaires={boutique.horaires} livraison={boutique.infos_livraison} />
      <TroisGestes moyens={moyens_paiement} whatsapp={boutique.whatsapp} />
    </div>
  );
};

export default AccueilBoutique;
