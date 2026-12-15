import React, { Suspense, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiBarChart2, FiShoppingBag, FiCreditCard, FiLayers, FiSettings, FiMail, FiLogOut, FiMenu, FiX } from 'react-icons/fi';
import ErrorBoundary from '../components/ErrorBoundary';
import { useAuth } from '../hooks/useAuth';
import { useBarreLaterale } from '../hooks/useBarreLaterale';
import MenuProfil from '../components/MenuProfil';
import { BoutonReduire, classeAside, classeLien, Libelle } from '../components/BarreReduite';

const LIENS = [
  { to: '/admin', texte: 'Statistiques', icone: FiBarChart2, fin: true },
  { to: '/admin/boutiques', texte: 'Boutiques', icone: FiShoppingBag },
  { to: '/admin/abonnements', texte: 'Paiements', icone: FiCreditCard },
  { to: '/admin/formules', texte: 'Formules', icone: FiLayers },
  { to: '/admin/reglages', texte: 'Réglages', icone: FiSettings },
  { to: '/admin/emails', texte: 'Emails', icone: FiMail },
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const { deconnexion } = useAuth();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [barreVisible, basculerBarre] = useBarreLaterale('admin');

  const quitter = () => {
    deconnexion();
    navigate('/');
  };

  const barre = (reduite) => (
    <nav aria-label="Navigation de l'administration" className={`flex flex-col h-full ${reduite ? 'px-3 py-4' : 'p-4'}`}>
      <div className={`mb-6 ${reduite ? 'flex justify-center' : 'px-2'}`}>
        {reduite ? (
          <img src="/logo.jpg" alt="ConakryMarket" title="ConakryMarket" className="w-10 h-10 rounded-xl object-cover" />
        ) : (
          <>
            <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Administration</p>
            <p className="font-black text-accent-dark">ConakryMarket</p>
          </>
        )}
      </div>
      <ul className="space-y-1 flex-1">
        {LIENS.map(({ to, texte, icone: Icone, fin }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={fin}
              onClick={() => setMenuOuvert(false)}
              title={reduite ? texte : undefined}
              className={({ isActive }) => classeLien(isActive, reduite)}
            >
              <Icone size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>{texte}</Libelle>
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="pt-4 border-t border-gray-100">
        <button type="button" onClick={quitter} title={reduite ? 'Déconnexion' : undefined} className={classeLien(false, reduite, true)}>
          <FiLogOut size={18} aria-hidden="true" className="shrink-0" /> <Libelle reduite={reduite}>Déconnexion</Libelle>
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background md:flex">
      <aside id="barre-laterale" className={classeAside(!barreVisible)}>
        {barre(!barreVisible)}
        <BoutonReduire reduite={!barreVisible} onBasculer={basculerBarre} idBarre="barre-laterale" />
      </aside>

      {menuOuvert && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-64 bg-white shadow-xl">{barre(false)}</div>
          <button type="button" aria-label="Fermer le menu" className="flex-1 bg-black/40" onClick={() => setMenuOuvert(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-100 px-4 md:px-8 py-3 flex items-center gap-3">
          <button type="button" aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'} className="md:hidden p-2 text-gray-600" onClick={() => setMenuOuvert((o) => !o)}>
            {menuOuvert ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
          <p className="flex-1 text-sm font-semibold text-gray-500">Administration</p>
          <MenuProfil lienProfil="/admin/profil" onDeconnexion={quitter} />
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
