import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api from '../services/api';
import { boutiqueChargee } from '../store/authSlice';

/**
 * Slug de la boutique du marchand connecté (null pour un visiteur, un admin, ou tant qu'il n'est pas connu).
 * La boutique n'est pas gardée d'une visite à l'autre : si elle manque (page rechargée), on la redemande sans bruit
 * — ni toast ni redirection, même si elle est suspendue : on est peut-être sur la vitrine d'un client.
 */
export const useMaBoutique = () => {
  const dispatch = useDispatch();
  const role = useSelector((s) => s.auth?.utilisateur?.role);
  const jeton = useSelector((s) => s.auth?.token);
  const boutique = useSelector((s) => s.auth?.boutique);
  const estMarchand = !!jeton && role === 'marchand';
  const slug = estMarchand ? boutique?.slug ?? null : null;

  useEffect(() => {
    if (!estMarchand || boutique?.slug) return undefined;
    let annule = false;
    api.get('/marchand/boutique', { silencieux: true, sansRedirection: true })
      .then((r) => { if (!annule && r?.data?.boutique) dispatch(boutiqueChargee({ ...boutique, ...r.data.boutique })); })
      .catch(() => {});
    return () => { annule = true; };
  }, [estMarchand, boutique, dispatch]);

  return slug;
};
