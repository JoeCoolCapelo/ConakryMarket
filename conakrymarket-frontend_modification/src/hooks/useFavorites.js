import { useSelector, useDispatch } from 'react-redux';
import {
  toggleFavorite,
  removeFavorite,
  clearFavorites,
  selectFavorites,
  selectFavoritesCount,
} from '../store/favoritesSlice';
import toast from 'react-hot-toast';

export const useFavorites = () => {
  const dispatch = useDispatch();
  const items = useSelector(selectFavorites);
  const count = useSelector(selectFavoritesCount);

  const isFavorite = (productId) => items.some((item) => item._id === productId);

  const toggle = (product) => {
    const wasFavorite = isFavorite(product._id);
    dispatch(toggleFavorite(product));
    toast.success(wasFavorite ? 'Retiré des favoris' : 'Ajouté aux favoris');
  };

  const remove = (productId) => {
    dispatch(removeFavorite(productId));
    toast.success('Retiré des favoris');
  };

  const clear = () => dispatch(clearFavorites());

  return { items, count, isFavorite, toggle, remove, clear };
};
