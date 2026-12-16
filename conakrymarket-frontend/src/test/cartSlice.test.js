import { describe, it, expect, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import reducer, { ajouter, changerQuantite, retirer, vider, selectPanier, selectTotal, majPrix } from '../store/cartSlice';

const creerStore = () => configureStore({ reducer: { cart: reducer } });
const article = (id, prix = 1000) => ({ produit_id: id, slug_produit: `p-${id}`, nom: `P${id}`, prix, image: null });

describe('cartSlice (un panier par boutique)', () => {
  it('garde séparés les paniers de deux boutiques', () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    store.dispatch(ajouter({ slug: 'b', article: { ...article('2'), quantite: 3 } }));
    expect(selectPanier('a')(store.getState()).map((l) => l.produit_id)).toEqual(['1']);
    expect(selectPanier('b')(store.getState()).map((l) => l.produit_id)).toEqual(['2']);
    expect(selectTotal('b')(store.getState())).toBe(3000);
    expect(selectPanier('c')(store.getState())).toEqual([]);
  });

  it('réajouter un produit déjà au panier rafraîchit son prix (et le panier persisté)', () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1', 1000) }));
    store.dispatch(ajouter({ slug: 'a', article: article('1', 800) }));
    const ligne = selectPanier('a')(store.getState())[0];
    expect(ligne.quantite).toBe(2);
    expect(ligne.prix).toBe(800);
    expect(JSON.parse(localStorage.getItem('panier:a'))[0].prix).toBe(800);
  });

  it('cumule la quantité d\'un même produit et la modifie', () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    expect(selectPanier('a')(store.getState())[0].quantite).toBe(2);
    store.dispatch(changerQuantite({ slug: 'a', produit_id: '1', quantite: 5 }));
    expect(selectTotal('a')(store.getState())).toBe(5000);
    store.dispatch(retirer({ slug: 'a', produit_id: '1' }));
    expect(selectPanier('a')(store.getState())).toEqual([]);
    expect(localStorage.getItem('panier:a')).toBeNull();
  });

  it('vider(a) laisse b intact', () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    store.dispatch(ajouter({ slug: 'b', article: article('2') }));
    store.dispatch(vider('a'));
    expect(selectPanier('a')(store.getState())).toEqual([]);
    expect(selectPanier('b')(store.getState())).toHaveLength(1);
    expect(localStorage.getItem('panier:a')).toBeNull();
    expect(localStorage.getItem('panier:b')).not.toBeNull();
  });

  it('restaure les deux paniers depuis localStorage au rechargement', async () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    store.dispatch(ajouter({ slug: 'b', article: article('2') }));
    vi.resetModules();
    const neuf = await import('../store/cartSlice');
    const rechargé = configureStore({ reducer: { cart: neuf.default } });
    expect(neuf.selectPanier('a')(rechargé.getState())[0].produit_id).toBe('1');
    expect(neuf.selectPanier('b')(rechargé.getState())[0].produit_id).toBe('2');
  });

  it('majPrix met à jour les prix des lignes concernées', () => {
    const store = creerStore();
    store.dispatch(ajouter({ slug: 'a', article: article('1') }));
    store.dispatch(ajouter({ slug: 'a', article: article('2', 500) }));
    store.dispatch(majPrix({ slug: 'a', prix: { 1: 800 } }));
    expect(selectPanier('a')(store.getState()).map((l) => l.prix)).toEqual([800, 500]);
    expect(JSON.parse(localStorage.getItem('panier:a'))[0].prix).toBe(800);
  });
});
