import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import Produits from '../pages/dashboard/Produits';
import ProduitFormulaire from '../pages/dashboard/ProduitFormulaire';
import { erreurApi, repondreGet } from './dashboardHelpers';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const future = { v7_startTransition: true, v7_relativeSplatPath: true };
const categories = { categories: [{ id: 'c1', nom: 'Robes', ordre: 0, nb_produits: 1 }] };
const produit = (extra = {}) => ({
  id: 'p1', nom: 'Robe wax', prix: 150000, stock: 4, categorie_id: 'c1', images: [], caracteristiques: [], actif: true,
  mis_en_avant: false, note_moyenne: 0, visible_en_vitrine: true, ...extra,
});

const monterListe = (chemin = '/dashboard/produits') => render(
  <MemoryRouter initialEntries={[chemin]} future={future}>
    <Routes><Route path="/dashboard/produits" element={<Produits />} /></Routes>
  </MemoryRouter>
);

const monterFormulaire = (chemin) => render(
  <MemoryRouter initialEntries={[chemin]} future={future}>
    <Routes>
      <Route path="/dashboard/produits" element={<div>Liste des produits</div>} />
      <Route path="/dashboard/produits/nouveau" element={<ProduitFormulaire />} />
      <Route path="/dashboard/produits/:id" element={<ProduitFormulaire />} />
    </Routes>
  </MemoryRouter>
);

describe('Produits (liste)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('liste les produits et signale « Masqué en vitrine » avec une infobulle', async () => {
    api.get.mockImplementation(async (url) => ({
      data: url === '/marchand/categories' ? categories : { produits: [produit(), produit({ id: 'p2', nom: 'Sac', visible_en_vitrine: false })], total: 2, page: 1, par_page: 20 },
    }));
    monterListe();
    expect(await screen.findByText('Robe wax')).toBeInTheDocument();
    expect(screen.getAllByText('150 000 GNF')).toHaveLength(2);
    const badge = screen.getByText('Masqué en vitrine');
    expect(badge).toHaveAttribute('title', expect.stringMatching(/formule/));
    expect(screen.getAllByText('Masqué en vitrine')).toHaveLength(1);
  });

  it('envoie recherche, catégorie et état au backend', async () => {
    api.get.mockImplementation(async (url) => ({
      data: url === '/marchand/categories' ? categories : { produits: [], total: 0, page: 1, par_page: 20 },
    }));
    monterListe();
    await screen.findByText('Aucun produit');
    fireEvent.change(screen.getByLabelText('Filtrer par état'), { target: { value: 'false' } });
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/produits', { params: { actif: 'false', page: 1, par_page: 20 } }));
    fireEvent.change(screen.getByLabelText('Rechercher un produit'), { target: { value: 'robe' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/marchand/produits', { params: { q: 'robe', actif: 'false', page: 1, par_page: 20 } }));
  });
});

describe('ProduitFormulaire', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repondreGet(api, { '/marchand/categories': categories });
  });

  const remplir = async () => {
    fireEvent.change(await screen.findByLabelText('Nom du produit'), { target: { value: 'Robe wax' } });
    fireEvent.change(screen.getByLabelText('Prix (GNF)'), { target: { value: '150000' } });
    fireEvent.change(screen.getByLabelText('Stock disponible'), { target: { value: '4' } });
  };
  const enregistrer = () => fireEvent.click(screen.getByRole('button', { name: /Enregistrer le produit/ }));

  it('affiche une erreur 400 sous le champ concerné', async () => {
    api.post.mockRejectedValue(erreurApi(400, { status: 400, code: 'VALIDATION', message: 'Données invalides', erreurs: [{ champ: 'body.prix', message: 'Le prix doit être positif.' }] }));
    monterFormulaire('/dashboard/produits/nouveau');
    await remplir();
    enregistrer();
    const message = await screen.findByText('Le prix doit être positif.');
    expect(message.previousElementSibling).toBe(screen.getByLabelText('Prix (GNF)'));
  });

  it('une limite de formule affiche le message avec un lien vers l\'abonnement', async () => {
    api.post.mockRejectedValue(erreurApi(403, { code: 'LIMITE_FORMULE', message: 'Votre formule permet 20 produits.' }));
    monterFormulaire('/dashboard/produits/nouveau');
    await remplir();
    enregistrer();
    expect(await screen.findByText(/Votre formule permet 20 produits\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /formules d'abonnement/ })).toHaveAttribute('href', '/dashboard/abonnement');
  });

  it('envoie les caractéristiques sous la forme [{ nom, valeur }]', async () => {
    api.post.mockResolvedValue({ data: { produit: produit() } });
    monterFormulaire('/dashboard/produits/nouveau');
    await remplir();
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une caractéristique/ }));
    fireEvent.change(screen.getByLabelText('Nom de la caractéristique 1'), { target: { value: 'Taille' } });
    fireEvent.change(screen.getByLabelText('Valeur de la caractéristique 1'), { target: { value: 'M' } });
    enregistrer();
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [url, corps, config] = api.post.mock.calls[0];
    expect(url).toBe('/marchand/produits');
    expect(corps).toMatchObject({ nom: 'Robe wax', prix: 150000, stock: 4, prix_barre: null, categorie_id: null, actif: true, mis_en_avant: false, images: [], caracteristiques: [{ nom: 'Taille', valeur: 'M' }] });
    expect(config).toEqual({ silencieux: true });
    expect(await screen.findByText('Liste des produits')).toBeInTheDocument();
  });

  it('modification : charge le produit et envoie un PATCH', async () => {
    repondreGet(api, { '/marchand/categories': categories, '/marchand/produits/p1': { produit: produit({ caracteristiques: [{ nom: 'Couleur', valeur: 'Bleu' }] }) } });
    api.patch.mockResolvedValue({ data: { produit: produit() } });
    monterFormulaire('/dashboard/produits/p1');
    expect(await screen.findByDisplayValue('Robe wax')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bleu')).toBeInTheDocument();
    enregistrer();
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0][0]).toBe('/marchand/produits/p1');
    expect(api.patch.mock.calls[0][1].caracteristiques).toEqual([{ nom: 'Couleur', valeur: 'Bleu' }]);
  });

  it('téléversement indisponible (503) : message dédié', async () => {
    api.post.mockRejectedValue(erreurApi(503, { code: 'IMAGES_INDISPONIBLES', message: 'indisponible' }));
    const { container } = monterFormulaire('/dashboard/produits/nouveau');
    await screen.findByLabelText('Nom du produit');
    const fichier = new File(['x'], 'photo.png', { type: 'image/png' });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [fichier] } });
    expect(await screen.findByText('Téléversement indisponible, réessayez plus tard')).toBeInTheDocument();
  });

  it('un téléversement réussi ajoute l\'image au produit envoyé', async () => {
    api.post.mockImplementation(async (url) => (url === '/marchand/images' ? { data: { url: 'https://res.cloudinary.com/x/image/upload/v1/b1/a.png' } } : { data: { produit: produit() } }));
    const { container } = monterFormulaire('/dashboard/produits/nouveau');
    await remplir();
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    await screen.findByAltText('Image 1');
    enregistrer();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/marchand/produits', expect.objectContaining({ images: ['https://res.cloudinary.com/x/image/upload/v1/b1/a.png'] }), { silencieux: true }));
  });
});
