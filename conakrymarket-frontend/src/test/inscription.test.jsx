import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import api from '../services/api';
import Register from '../pages/Register';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const monter = () => {
  const store = configureStore({ reducer: { auth: authReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inscription']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/inscription" element={<Register />} />
          <Route path="/dashboard" element={<p>espace marchand</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
};

const erreurApi = (status, data) => Object.assign(new Error('api'), { response: { status, data } });

const remplir = async (user) => {
  await user.type(screen.getByLabelText('Nom complet'), 'Mamadou Diallo');
  await user.type(screen.getByLabelText('Email'), 'mamadou@example.com');
  await user.type(screen.getByLabelText('Téléphone'), '+224620000000');
  await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1');
  await user.type(screen.getByLabelText('Nom de la boutique'), 'Chez Fanta');
};

describe('page Inscription', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pré-remplit le slug depuis le nom de la boutique et affiche le lien en direct', async () => {
    const user = userEvent.setup();
    monter();
    await user.type(screen.getByLabelText('Nom de la boutique'), 'Boutique Fanta & Fils');
    expect(screen.getByLabelText('Adresse de la boutique')).toHaveValue('boutique-fanta-fils');
    expect(screen.getByText(`${window.location.origin}/b/boutique-fanta-fils`)).toBeInTheDocument();
  });

  it("n'écrase plus un slug modifié à la main", async () => {
    const user = userEvent.setup();
    monter();
    await user.type(screen.getByLabelText('Nom de la boutique'), 'Chez');
    const slug = screen.getByLabelText('Adresse de la boutique');
    await user.clear(slug);
    await user.type(slug, 'mon-lien');
    await user.type(screen.getByLabelText('Nom de la boutique'), ' Fanta');
    expect(slug).toHaveValue('mon-lien');
  });

  it('affiche une erreur 400 sous le champ concerné', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(erreurApi(400, {
      status: 400, code: 'VALIDATION', message: 'Données invalides',
      erreurs: [{ champ: 'body.telephone', message: 'Téléphone invalide' }],
    }));
    monter();
    await remplir(user);
    await user.click(screen.getByRole('button', { name: /Créer ma boutique/ }));
    expect(await screen.findByText('Téléphone invalide')).toBeInTheDocument();
    expect(screen.getByLabelText('Téléphone')).toHaveAttribute('aria-invalid', 'true');
  });

  it('affiche un 409 SLUG_INDISPONIBLE sous le slug', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(erreurApi(409, { status: 409, code: 'SLUG_INDISPONIBLE', message: 'Cette adresse est déjà utilisée.' }));
    monter();
    await remplir(user);
    await user.click(screen.getByRole('button', { name: /Créer ma boutique/ }));
    const message = await screen.findByText('Cette adresse est déjà utilisée.');
    expect(screen.getByLabelText('Adresse de la boutique').closest('div').parentElement).toContainElement(message);
  });

  it('affiche un 409 EMAIL_UTILISE sous l\'email', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(erreurApi(409, { status: 409, code: 'EMAIL_UTILISE', message: 'Cet email est déjà utilisé.' }));
    monter();
    await remplir(user);
    await user.click(screen.getByRole('button', { name: /Créer ma boutique/ }));
    expect(await screen.findByText('Cet email est déjà utilisé.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('envoie la boutique imbriquée, ouvre la session et redirige vers /dashboard', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ data: {
      token: 'jeton', user: { id: 'u1', nom: 'Mamadou Diallo', role: 'marchand' },
      boutique: { slug: 'chez-fanta', nom: 'Chez Fanta' },
    } });
    const store = monter();
    await remplir(user);
    await user.click(screen.getByRole('button', { name: /Créer ma boutique/ }));
    expect(await screen.findByText('espace marchand')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe('/auth/inscription');
    expect(api.post.mock.calls[0][1]).toEqual({
      nom: 'Mamadou Diallo', email: 'mamadou@example.com', telephone: '+224620000000', mot_de_passe: 'motdepasse1',
      boutique: { nom: 'Chez Fanta', slug: 'chez-fanta', ville: 'Conakry' },
    });
    expect(store.getState().auth.token).toBe('jeton');
    await waitFor(() => expect(localStorage.getItem('token')).toBe('jeton'));
  });
});
