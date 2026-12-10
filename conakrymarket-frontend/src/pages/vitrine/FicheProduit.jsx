import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiMinus, FiPlus, FiStar } from 'react-icons/fi';
import toast from 'react-hot-toast';
import ReviewCard from '../../components/ReviewCard';
import { useCart } from '../../hooks/useCart';
import { produit as chargerProduit, avisProduit } from '../../services/vitrine';
import { formatPrice } from '../../utils/formatPrice';
import { imageOptimisee } from '../../utils/imageCloudinary';
import { IMAGE_INDISPONIBLE } from '../../utils/imageIndisponible';

const FicheProduit = () => {
  const { slug, produitSlug } = useParams();
  const panier = useCart(slug);
  const [produit, setProduit] = useState(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [indisponible, setIndisponible] = useState(false); // erreur autre que 404
  const [image, setImage] = useState(0);
  const [quantite, setQuantite] = useState(1);
  const [avis, setAvis] = useState({ avis: [], total: 0, page: 1, par_page: 10 });

  useEffect(() => {
    let annule = false;
    setProduit(null);
    setIntrouvable(false);
    setIndisponible(false);
    setImage(0);
    setQuantite(1);
    chargerProduit(slug, produitSlug)
      .then((d) => !annule && setProduit(d.produit))
      .catch((e) => {
        if (annule) return;
        if (e?.response?.status === 404) setIntrouvable(true);
        else setIndisponible(true);
      });
    return () => { annule = true; };
  }, [slug, produitSlug]);

  const chargerAvis = (page) =>
    avisProduit(slug, produitSlug, { page }).then(setAvis).catch(() => {});
  useEffect(() => { chargerAvis(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [slug, produitSlug]);

  if (indisponible) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-2">Produit momentanément indisponible</h1>
        <p className="text-gray-600 mb-4">Veuillez réessayer dans quelques instants.</p>
        <Link to={`/b/${slug}/produits`} className="text-boutique font-semibold hover:underline">Retour aux produits</Link>
      </div>
    );
  }
  if (introuvable) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-2">Produit introuvable</h1>
        <Link to={`/b/${slug}/produits`} className="text-boutique font-semibold hover:underline">Retour aux produits</Link>
      </div>
    );
  }
  if (!produit) return <div className="p-8 text-center text-stone-500">Chargement…</div>;

  const dejaDansPanier = panier.items.find((l) => l.produit_id === produit.id)?.quantite || 0;
  const restant = Math.max(0, produit.stock - dejaDansPanier);
  const quantiteMax = Math.max(1, restant);

  const ajouter = () => {
    if (restant <= 0) return;
    panier.ajouter({
      produit_id: produit.id,
      slug_produit: produit.slug,
      nom: produit.nom,
      prix: produit.prix,
      image: produit.images?.[0] || null,
      stock: produit.stock,
      quantite: Math.min(quantite, restant),
    });
    setQuantite(1);
    toast.success('Ajouté au panier');
  };

  const nbPagesAvis = Math.max(1, Math.ceil(avis.total / avis.par_page));

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <div className="aspect-square bg-white rounded-3xl border border-stone-100 overflow-hidden">
            <img
              src={imageOptimisee(produit.images?.[image], 900) || IMAGE_INDISPONIBLE}
              alt={produit.nom}
              className="w-full h-full object-contain p-4"
            />
          </div>
          {produit.images?.length > 1 && (
            <div className="flex gap-3 mt-4 overflow-x-auto">
              {produit.images.map((url, i) => (
                <button key={url} type="button" onClick={() => setImage(i)} aria-label={`Image ${i + 1}`}
                  className={`w-20 h-20 shrink-0 rounded-xl overflow-hidden border-2 ${i === image ? 'border-boutique' : 'border-gray-200'}`}>
                  <img src={imageOptimisee(url, 200)} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {produit.categorie && (
            <Link to={`/b/${slug}/produits?categorie=${encodeURIComponent(produit.categorie.slug)}`} className="text-sm font-semibold text-boutique hover:underline">
              {produit.categorie.nom}
            </Link>
          )}
          <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mt-1 mb-3">{produit.nom}</h1>
          <div className="flex items-center gap-2 mb-4 text-sm text-gray-600">
            <FiStar className="text-yellow-400 fill-current" />
            <span className="font-semibold">{Number(produit.note_moyenne || 0).toFixed(1)}</span>
            <span>({produit.nb_avis} avis)</span>
          </div>
          <p className="mb-1">
            <span className="text-3xl font-black text-boutique">{formatPrice(produit.prix)}</span>
            {produit.prix_barre > produit.prix && (
              <span className="ml-3 text-lg text-gray-400 line-through">{formatPrice(produit.prix_barre)}</span>
            )}
          </p>
          <p className={`text-sm font-semibold mb-6 ${produit.stock > 0 ? 'text-secondary' : 'text-red-600'}`}>
            {produit.stock > 0 ? `En stock (${produit.stock} disponible${produit.stock > 1 ? 's' : ''})` : 'Rupture de stock'}
          </p>

          {produit.description && <p className="text-gray-700 leading-relaxed whitespace-pre-line mb-6">{produit.description}</p>}

          {produit.stock > 0 && (
            <div className="flex items-center gap-4 mb-6">
              <div className="flex items-center gap-3 bg-gray-50 rounded-full p-1 border border-stone-200">
                <button type="button" aria-label="Diminuer la quantité" disabled={quantite <= 1} onClick={() => setQuantite((q) => q - 1)}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white disabled:opacity-50"><FiMinus /></button>
                <span className="w-8 text-center font-medium" aria-label="Quantité">{Math.min(quantite, quantiteMax)}</span>
                <button type="button" aria-label="Augmenter la quantité" disabled={quantite >= quantiteMax} onClick={() => setQuantite((q) => q + 1)}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white disabled:opacity-50"><FiPlus /></button>
              </div>
              <button type="button" onClick={ajouter} disabled={restant <= 0}
                className="flex-1 bg-boutique text-sur-boutique font-semibold py-3.5 rounded-full hover:opacity-90 disabled:opacity-50 transition-opacity">
                Ajouter au panier
              </button>
            </div>
          )}
          {dejaDansPanier > 0 && (
            <p className="text-sm text-gray-600 mb-6">
              {dejaDansPanier} déjà dans votre panier. <Link to={`/b/${slug}/panier`} className="text-boutique font-semibold hover:underline">Voir le panier</Link>
            </p>
          )}

          {produit.caracteristiques?.length > 0 && (
            <dl className="border-t border-gray-100 pt-4 space-y-2 text-sm">
              {produit.caracteristiques.map(({ nom, valeur }) => (
                <div key={nom} className="flex gap-3">
                  <dt className="w-40 shrink-0 font-semibold text-gray-700">{nom}</dt>
                  <dd className="text-gray-600">{valeur}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <section className="mt-14">
        <h2 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-6">Avis clients ({avis.total})</h2>
        {avis.avis.length === 0 ? (
          <p className="text-gray-600">Aucun avis pour le moment.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {avis.avis.map((a, i) => <ReviewCard key={`${a.cree_le}-${i}`} avis={a} />)}
          </div>
        )}
        {nbPagesAvis > 1 && (
          <nav aria-label="Pagination des avis" className="flex items-center justify-center gap-4 mt-8">
            <button type="button" disabled={avis.page <= 1} onClick={() => chargerAvis(avis.page - 1)} className="px-5 py-2 rounded-full border border-stone-200 bg-white text-sm font-semibold disabled:opacity-50">Précédent</button>
            <span className="text-sm text-gray-600">Page {avis.page} sur {nbPagesAvis}</span>
            <button type="button" disabled={avis.page >= nbPagesAvis} onClick={() => chargerAvis(avis.page + 1)} className="px-5 py-2 rounded-full border border-stone-200 bg-white text-sm font-semibold disabled:opacity-50">Suivant</button>
          </nav>
        )}
      </section>
    </div>
  );
};

export default FicheProduit;
