import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import MotDePasseOublie from '../pages/MotDePasseOublie';
import ReinitialiserMotDePasse from '../pages/ReinitialiserMotDePasse';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const monter = (chemin) => render(
  <MemoryRouter initialEntries={[chemin]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes>
      <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />
      <Route path="/reinitialiser-mot-de-passe" element={<ReinitialiserMotDePasse />} />
      <Route path="/reinitialiser-mot-de-passe/:jeton" element={<ReinitialiserMotDePasse />} />
      <Route path="/connexion" element={<p>page connexion</p>} />
    </Routes>
  </MemoryRouter>
);

describe('mot de passe oublié', () => {
  beforeEach(() => vi.clearAllMocks());

  it("affiche le message générique de l'API après l'envoi", async () => {
    api.post.mockResolvedValue({ data: { message: 'Si un compte existe, un lien vient d’être envoyé.' } });
    monter('/mot-de-passe-oublie');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Adresse email'), 'inconnu@example.com');
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
    expect(await screen.findByText('Si un compte existe, un lien vient d’être envoyé.')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe('/auth/mot-de-passe-oublie');
    expect(api.post.mock.calls[0][1]).toEqual({ email: 'inconnu@example.com' });
  });
});

describe('réinitialisation du mot de passe', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuse deux mots de passe différents sans appeler l\'API', async () => {
    monter('/reinitialiser-mot-de-passe/abc');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'motdepasse1');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse2');
    await user.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(screen.getByText('Les mots de passe ne sont pas identiques.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('envoie le jeton du lien puis redirige vers /connexion', async () => {
    api.post.mockResolvedValue({ data: { message: 'Mot de passe modifié. Vous pouvez vous connecter.' } });
    monter('/reinitialiser-mot-de-passe/abc');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'motdepasse1');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse1');
    await user.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('page connexion')).toBeInTheDocument();
    expect(api.post.mock.calls[0][1]).toEqual({ jeton: 'abc', mot_de_passe: 'motdepasse1' });
  });

  it('affiche « Lien invalide ou expiré » sur JETON_INVALIDE, avec un lien pour en redemander un', async () => {
    api.post.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 400, data: { code: 'JETON_INVALIDE', message: 'Lien de réinitialisation invalide ou expiré.' } } }));
    monter('/reinitialiser-mot-de-passe/vieux');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'motdepasse1');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse1');
    await user.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('Lien invalide ou expiré')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /nouveau lien/ })).toHaveAttribute('href', '/mot-de-passe-oublie');
  });

  it('lien sécurisé : lit le jeton après « # », l\'envoie et le retire de la barre d\'adresse', async () => {
    window.history.replaceState(null, '', '/reinitialiser-mot-de-passe#jeton_-secret');
    api.post.mockResolvedValue({ data: { message: 'ok' } });
    monter('/reinitialiser-mot-de-passe#jeton_-secret');
    expect(window.location.href).not.toContain('jeton_-secret');
    expect(window.location.pathname).toBe('/reinitialiser-mot-de-passe');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'motdepasse1');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse1');
    await user.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('page connexion')).toBeInTheDocument();
    expect(api.post.mock.calls[0][1]).toEqual({ jeton: 'jeton_-secret', mot_de_passe: 'motdepasse1' });
  });

  it('lien sans jeton : « Lien invalide ou expiré » tout de suite, sans formulaire', () => {
    monter('/reinitialiser-mot-de-passe');
    expect(screen.getByText('Lien invalide ou expiré')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nouveau mot de passe')).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});
