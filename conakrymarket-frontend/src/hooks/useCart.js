import { useSelector, useDispatch } from 'react-redux';
import { ajouter, changerQuantite, retirer, vider, selectPanier, selectTotal, selectNombreArticles } from '../store/cartSlice';

// Panier de la boutique `slug` (sans slug : panier vide, par ex. hors vitrine).
export const useCart = (slug) => {
  const dispatch = useDispatch();
  const items = useSelector(selectPanier(slug));
  const total = useSelector(selectTotal(slug));
  const count = useSelector(selectNombreArticles(slug));

  return {
    items,
    total,
    count,
    ajouter: (article) => slug && dispatch(ajouter({ slug, article })),
    changerQuantite: (produit_id, quantite) => slug && dispatch(changerQuantite({ slug, produit_id, quantite })),
    retirer: (produit_id) => slug && dispatch(retirer({ slug, produit_id })),
    vider: () => slug && dispatch(vider(slug)),
  };
};
