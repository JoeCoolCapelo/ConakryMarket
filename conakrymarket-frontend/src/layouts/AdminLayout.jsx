import React, { Suspense, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiBarChart2, FiShoppingBag, FiCreditCard, FiLayers, FiSettings, FiMail, FiUser, FiLogOut, FiMenu, FiX } from 'react-icons/fi';
import ErrorBoundary from '../components/ErrorBoundary';
import { useAuth } from '../hooks/useAuth';

const LIENS = [
  { to: '/admin', texte: 'Statistiques', icone: FiBarChart2, fin: true },
  { to: '/admin/boutiques', texte: 'Boutiques', icone: FiShoppingBag },
  { to: '/admin/abonnements', texte: 'Paiements', icone: FiCreditCard },
  { to: '/admin/formules', texte: 'Formules', icone: FiLayers },
  { to: '/admin/reglages', texte: 'Réglages', icone: FiSettings },
  { to: '/admin/emails', texte: 'Emails', icone: FiMail },
  { to: '/admin/profil', texte: 'Profil', icone: FiUser },
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const { deconnexion } = useAuth();
  const [menuOuvert, setMenuOuvert] = useState(false);

  const quitter = () => {
    deconnexion();
    navigate('/');
  };

  const barre = (
    <nav aria-label="Navigation de l'administration" className="flex flex-col h-full p-4">
      <div className="mb-6 px-2">
        <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Administration</p>
        <p className="font-black text-accent-dark">ConakryMarket</p>
      </div>
      <ul className="space-y-1 flex-1">
        {LIENS.map(({ to, texte, icone: Icone, fin }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={fin}
              onClick={() => setMenuOuvert(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  isActive ? 'bg-primary text-white shadow-md shadow-primary/30' : 'text-gray-600 hover:bg-background-alt hover:text-primary'
                }`
              }
            >
              <Icone size={18} /> {texte}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="pt-4 border-t border-gray-100">
        <button type="button" onClick={quitter} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-red-50 hover:text-red-600">
          <FiLogOut size={18} /> Déconnexion
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background md:flex">
      <aside className="hidden md:block w-64 bg-white border-r border-gray-100 flex-shrink-0 sticky top-0 h-screen">{barre}</aside>

      {menuOuvert && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-64 bg-white shadow-xl">{barre}</div>
          <button type="button" aria-label="Fermer le menu" className="flex-1 bg-black/40" onClick={() => setMenuOuvert(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <header className="md:hidden bg-white border-b border-gray-100 px-4 py-3">
          <button type="button" aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'} className="p-2 text-gray-600" onClick={() => setMenuOuvert((o) => !o)}>
            {menuOuvert ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
        </header>
        <main className="p-4 md:p-8">
          <ErrorBoundary>
            <Suspense fallback={<div className="p-8 text-center text-stone-500">Chargement…</div>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
