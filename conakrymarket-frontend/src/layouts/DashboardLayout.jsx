import React, { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useStore } from 'react-redux';
import { FiMenu, FiX, FiLock, FiHome, FiShoppingBag } from 'react-icons/fi';
import ErrorBoundary from '../components/ErrorBoundary';
import BarreLaterale from '../components/dashboard/BarreLaterale';
import BandeauAlerte from '../components/dashboard/BandeauAlerte';
import BandeauConfirmationEmail from '../components/dashboard/BandeauConfirmationEmail';
import PartagerLien from '../components/dashboard/PartagerLien';
import MenuProfil from '../components/MenuProfil';
import { BoutonReduire, classeAside } from '../components/BarreReduite';
import { useBarreLaterale } from '../hooks/useBarreLaterale';
import { lireBoutique } from '../services/marchand';
import { boutiqueChargee } from '../store/authSlice';
import { useAuth } from '../hooks/useAuth';
import { cleLienPartage } from '../utils/lienPartage';


const PAGE_ABONNEMENT = '/dashboard/abonnement';
const PAGE_BLOQUEE = '/dashboard/bloquee';

// Les pages reçoivent via useOutletContext() : { donnees, lienPartage, fusionnerDonnees, aPartage }.
// `donnees` = réponse de GET /marchand/boutique (+ alerteJours), null tant qu'elle n'est pas arrivée (ou si elle est refusée :
// une boutique suspendue doit pouvoir atteindre la page Abonnement).
// `fusionnerDonnees({ boutique?, lien?, moyens_paiement? })` met à jour `donnees` (et le store) après une modification.
const DashboardLayout = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { deconnexion } = useAuth();
  const [donnees, setDonnees] = useState(null);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [lienPartage, setLienPartage] = useState(false);
  const [suspendue, setSuspendue] = useState(false);
  const [erreurChargement, setErreurChargement] = useState(false);
  const [essai, setEssai] = useState(0);
  const [barreVisible, basculerBarre] = useBarreLaterale('dashboard');

  // Rechargé à chaque changement de page : abonnement, compteurs et logo restent à jour.
  // Pas d'appel sur la page « bloquée » : toute route marchand y est refusée et l'intercepteur redirigerait vers elle-même.
  useEffect(() => {
    if (pathname === PAGE_BLOQUEE) return undefined;
    let annule = false;
    lireBoutique()
      .then((d) => {
        if (annule) return;
        setSuspendue(false);
        setErreurChargement(false);
        setDonnees(d);
        dispatch(boutiqueChargee({ ...store.getState().auth.boutique, ...d.boutique }));
      })
      .catch((err) => {
        if (annule) return;
        const code = err?.response?.status === 403 ? err.response.data?.code : null;
        if (code === 'BOUTIQUE_SUSPENDUE') {
          // Seule la page Abonnement reste accessible : on y mène (replace : pas de boucle avec le bouton retour).
          setSuspendue(true);
          if (pathname !== PAGE_ABONNEMENT) navigate(PAGE_ABONNEMENT, { replace: true });
        } else if (code === 'BOUTIQUE_BLOQUEE') {
          navigate(PAGE_BLOQUEE, { replace: true });
        } else {
          // 5xx ou réseau : les pages qui attendent `donnees` ne doivent pas rester bloquées sur « Chargement… ».
          setErreurChargement(true);
        }
      });
    return () => { annule = true; };
  }, [pathname, dispatch, store, navigate, essai]);

  const fusionnerDonnees = ({ boutique, ...reste }) => {
    setDonnees((d) => (d ? { ...d, ...reste, boutique: { ...d.boutique, ...boutique } } : d));
    if (boutique) dispatch(boutiqueChargee({ ...store.getState().auth.boutique, ...boutique }));
  };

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

  const barre = (reduite) => (
    <BarreLaterale nomBoutique={donnees?.boutique?.nom} slug={slug} nouvellesCommandes={donnees?.compteurs?.commandes_nouvelles ?? 0} onNavigation={() => setMenuOuvert(false)} onDeconnexion={quitter} reduite={reduite} />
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
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-100 px-4 md:px-8 py-3 flex items-center justify-between gap-3">
          <button type="button" aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'} className="md:hidden p-2 text-gray-600" onClick={() => setMenuOuvert((o) => !o)}>
            {menuOuvert ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
          <nav aria-label="Liens rapides" className="flex-1 flex items-center gap-1 sm:gap-2 text-sm font-semibold">
            <Link to="/" aria-label="Accueil" className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-gray-600 hover:bg-background-alt hover:text-primary">
              <FiHome aria-hidden="true" size={18} /> <span className="hidden sm:inline">Accueil</span>
            </Link>
            {slug && (
              <Link to={`/b/${slug}`} aria-label="Voir ma boutique" className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-gray-600 hover:bg-background-alt hover:text-primary whitespace-nowrap">
                <FiShoppingBag aria-hidden="true" size={18} /> <span className="hidden sm:inline">Voir ma boutique</span>
              </Link>
            )}
          </nav>
          {slug && <PartagerLien slug={slug} nom={donnees?.boutique?.nom} onPartage={aPartage} />}
          <MenuProfil lienProfil="/dashboard/profil" onDeconnexion={quitter} />
        </header>

        {/* Emplacement des bandeaux : d'autres bandeaux (boutique suspendue…) s'ajoutent ici. */}
        <div className="px-4 md:px-8 pt-4 space-y-3 empty:hidden" data-emplacement="bandeaux">
          {suspendue && (
            <div role="alert" className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg shadow-sm flex items-start gap-3">
              <FiLock className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-800">
                <p className="font-bold">Boutique suspendue</p>
                <p>Votre boutique n'est plus visible de vos clients. <Link to={PAGE_ABONNEMENT} className="font-medium underline">Renouvelez votre abonnement</Link> pour la rouvrir.</p>
              </div>
            </div>
          )}
          <BandeauConfirmationEmail />
          <BandeauAlerte jours={donnees?.alerteJours ?? null} />
        </div>

        <main className="p-4 md:p-8">
          <ErrorBoundary>
            <Suspense fallback={<div className="p-8 text-center text-stone-500">Chargement…</div>}>
              {erreurChargement && !donnees && pathname !== PAGE_BLOQUEE ? (
                <div role="alert" className="text-center py-16 space-y-4">
                  <p className="text-red-600">Impossible de charger votre boutique pour le moment.</p>
                  <button type="button" onClick={() => { setErreurChargement(false); setEssai((n) => n + 1); }} className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold">
                    Réessayer
                  </button>
                </div>
              ) : (
                <Outlet context={{ donnees, lienPartage, fusionnerDonnees, aPartage }} />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
