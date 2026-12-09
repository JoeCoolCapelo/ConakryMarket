import React, { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useStore } from 'react-redux';
import { FiMenu, FiX } from 'react-icons/fi';
import ErrorBoundary from '../components/ErrorBoundary';
import BarreLaterale from '../components/dashboard/BarreLaterale';
import BandeauAlerte from '../components/dashboard/BandeauAlerte';
import PartagerLien from '../components/dashboard/PartagerLien';
import { lireBoutique } from '../services/marchand';
import { boutiqueChargee } from '../store/authSlice';
import { useAuth } from '../hooks/useAuth';

// Clé par slug : le slug est la seule identité de boutique présente après un rechargement (le store n'est pas persisté).
const cleLienPartage = (slug) => `lien-partage:${slug}`;

// Les pages reçoivent via useOutletContext() : { donnees, lienPartage }.
// `donnees` = réponse de GET /marchand/boutique (+ alerteJours), null tant qu'elle n'est pas arrivée (ou si elle est refusée :
// une boutique suspendue doit pouvoir atteindre la page Abonnement).
const DashboardLayout = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { deconnexion } = useAuth();
  const [donnees, setDonnees] = useState(null);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [lienPartage, setLienPartage] = useState(false);

  // Rechargé à chaque changement de page : abonnement, compteurs et logo restent à jour.
  useEffect(() => {
    let annule = false;
    lireBoutique()
      .then((d) => {
        if (annule) return;
        setDonnees(d);
        dispatch(boutiqueChargee({ ...store.getState().auth.boutique, ...d.boutique }));
      })
      .catch(() => {});
    return () => { annule = true; };
  }, [pathname, dispatch, store]);

  const slug = donnees?.boutique?.slug;
  useEffect(() => {
    setLienPartage(!!slug && localStorage.getItem(cleLienPartage(slug)) === '1');
  }, [slug]);

  const aPartage = () => {
    if (slug) localStorage.setItem(cleLienPartage(slug), '1');
    setLienPartage(true);
  };

  const quitter = () => {
    deconnexion();
    navigate('/');
  };

  const barre = (
    <BarreLaterale nomBoutique={donnees?.boutique?.nom} slug={slug} onNavigation={() => setMenuOuvert(false)} onDeconnexion={quitter} />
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
        <header className="bg-white border-b border-gray-100 px-4 md:px-8 py-3 flex items-center justify-between gap-3">
          <button type="button" aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'} className="md:hidden p-2 text-gray-600" onClick={() => setMenuOuvert((o) => !o)}>
            {menuOuvert ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
          <div className="flex-1" />
          {slug && <PartagerLien slug={slug} onPartage={aPartage} />}
        </header>

        {/* Emplacement des bandeaux : d'autres bandeaux (boutique suspendue…) s'ajoutent ici. */}
        <div className="px-4 md:px-8 pt-4 space-y-3 empty:hidden" data-emplacement="bandeaux">
          <BandeauAlerte jours={donnees?.alerteJours ?? null} />
        </div>

        <main className="p-4 md:p-8">
          <ErrorBoundary>
            <Suspense fallback={<div className="p-8 text-center text-stone-500">Chargement…</div>}>
              <Outlet context={{ donnees, lienPartage }} />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
