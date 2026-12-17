import React from 'react';
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import cartReducer, { ajouter } from '../store/cartSlice';
import api from '../services/api';
import VitrineLayout from '../layouts/VitrineLayout';
import Panier from '../pages/vitrine/Panier';
import Commande from '../pages/vitrine/Commande';
import Confirmation from '../pages/vitrine/Confirmation';
import Suivi from '../pages/vitrine/Suivi';
import MesCommandes from '../pages/vitrine/MesCommandes';
import Produits from '../pages/vitrine/Produits';
import FicheProduit from '../pages/vitrine/FicheProduit';
import AccueilBoutique from '../pages/vitrine/AccueilBoutique';
import PageIntrouvable from '../pages/vitrine/PageIntrouvable';

// Les animations framer-motion (whileInView) exigent IntersectionObserver, absent de jsdom.
class ObservateurVisible {
  constructor(rappel) { this.rappel = rappel; }
  observe(cible) { this.rappel([{ target: cible, isIntersecting: true, intersectionRatio: 1 }]); }
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', ObservateurVisible);

export const infosBoutique = (surcharge = {}) => ({
  boutique: {
    slug: 'b', nom: 'Chez Awa', logo_url: null, banniere_url: null, couleur_principale: '#123456',
    description: 'Mode et accessoires', telephone: '622000000', whatsapp: '622000000', adresse: null, ville: 'Conakry',
  },
  disponible: true,
  afficher_mention: true,
  moyens_paiement: [{ type: 'orange_money', numero: '622 11 22 33' }, { type: 'especes_livraison', numero: null }],
  ...surcharge,
});

export const article = (id, extra = {}) => ({
  produit_id: id, slug_produit: `produit-${id}`, nom: `Produit ${id}`, prix: 10000, image: null, ...extra,
});

// Réponses GET par URL exacte ; une URL inconnue lève une erreur pour repérer les appels imprévus.
export const repondre = (routes) => {
  api.get.mockImplementation(async (url) => {
    if (!(url in routes)) throw new Error(`URL inattendue ${url}`);
    const r = routes[url];
    if (r instanceof Error) throw r;
    return { data: r };
  });
};

export const erreurApi = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

// Monte le layout de la vitrine avec les pages concernées ; `paniers` : { slug: [articles] } préchargés.
export const monter = (chemin, { paniers = {}, state } = {}) => {
  const store = configureStore({ reducer: { cart: cartReducer } });
  for (const [slug, articles] of Object.entries(paniers)) {
    for (const a of articles) store.dispatch(ajouter({ slug, article: a }));
  }
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[{ pathname: chemin.split('?')[0], search: chemin.includes('?') ? `?${chemin.split('?')[1]}` : '', state }]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/b/:slug" element={<VitrineLayout />}>
            <Route index element={<div>Page accueil</div>} />
            <Route path="accueil" element={<AccueilBoutique />} />
            <Route path="produits" element={<Produits />} />
            <Route path="produits/:produitSlug" element={<FicheProduit />} />
            <Route path="panier" element={<Panier />} />
            <Route path="commande" element={<Commande />} />
            <Route path="commande/confirmation" element={<Confirmation />} />
            <Route path="commandes" element={<MesCommandes />} />
            <Route path="suivi/:jeton" element={<Suivi />} />
            <Route path="*" element={<PageIntrouvable />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
};

export const suiviFixture = (surcharge = {}) => ({
  commande: {
    reference: 'CMD-0042', statut: 'livree', montant_total: 30000, mode_paiement: 'orange_money',
    cree_le: '2026-12-01T10:00:00.000Z', client: { nom: 'Mariama', ville: 'Conakry', quartier: 'Kaloum' },
    articles: [
      { produit_id: 'p1', nom: 'Robe', prix_unitaire: 10000, quantite: 1, sous_total: 10000 },
      { produit_id: 'p2', nom: 'Sac', prix_unitaire: 10000, quantite: 2, sous_total: 20000 },
    ],
    historique: [
      { statut: 'nouvelle', date: '2026-12-01T10:00:00.000Z' },
      { statut: 'livree', date: '2026-12-03T10:00:00.000Z' },
    ],
  },
  boutique: { nom: 'Chez Awa', logo_url: null, telephone: null, whatsapp: null, adresse: null, ville: null, disponible: true },
  instructions_paiement: { type: 'orange_money', numero: '622 11 22 33', montant_total: 30000, reference: 'CMD-0042' },
  avis_possibles: [{ produit_id: 'p2', nom: 'Sac' }],
  ...surcharge,
});
