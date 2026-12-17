import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import VitrineLayout from '../layouts/VitrineLayout';
import AccueilBoutique from '../pages/vitrine/AccueilBoutique';
import Produits from '../pages/vitrine/Produits';
import FicheProduit from '../pages/vitrine/FicheProduit';
import Panier from '../pages/vitrine/Panier';
import Commande from '../pages/vitrine/Commande';
import Confirmation from '../pages/vitrine/Confirmation';
import MesCommandes from '../pages/vitrine/MesCommandes';
import Suivi from '../pages/vitrine/Suivi';
import PageIntrouvable from '../pages/vitrine/PageIntrouvable';
import { RouteMarchand, RouteAdmin } from './Gardes';

// Pages plateforme, dashboard et admin sont chargés à la demande pour ne pas alourdir la vitrine.
const PlateformeLayout = lazy(() => import('../layouts/PlateformeLayout'));
const NotFound = lazy(() => import('../pages/NotFound'));
const Home = lazy(() => import('../pages/Home'));
const MonEspace = lazy(() => import('../pages/MonEspace'));
const Register = lazy(() => import('../pages/Register'));
const Login = lazy(() => import('../pages/Login'));
const PageLegale = lazy(() => import('../pages/PageLegale'));
const MotDePasseOublie = lazy(() => import('../pages/MotDePasseOublie'));
const ReinitialiserMotDePasse = lazy(() => import('../pages/ReinitialiserMotDePasse'));
const ConfirmerEmail = lazy(() => import('../pages/ConfirmerEmail'));
const DashboardLayout = lazy(() => import('../layouts/DashboardLayout'));
const AdminLayout = lazy(() => import('../layouts/AdminLayout'));
const TableauDeBord = lazy(() => import('../pages/dashboard/TableauDeBord'));
const ProduitsMarchand = lazy(() => import('../pages/dashboard/Produits'));
const ProduitFormulaire = lazy(() => import('../pages/dashboard/ProduitFormulaire'));
const Categories = lazy(() => import('../pages/dashboard/Categories'));
const Promotions = lazy(() => import('../pages/dashboard/Promotions'));
const Commandes = lazy(() => import('../pages/dashboard/Commandes'));
const CommandeDetail = lazy(() => import('../pages/dashboard/CommandeDetail'));
const Clients = lazy(() => import('../pages/dashboard/Clients'));
const Avis = lazy(() => import('../pages/dashboard/Avis'));
const Reglages = lazy(() => import('../pages/dashboard/Reglages'));
const Abonnement = lazy(() => import('../pages/dashboard/Abonnement'));
const Profil = lazy(() => import('../pages/dashboard/Profil'));
const Bloquee = lazy(() => import('../pages/dashboard/Bloquee'));
const Statistiques = lazy(() => import('../pages/admin/Statistiques'));
const BoutiquesAdmin = lazy(() => import('../pages/admin/Boutiques'));
const BoutiqueFiche = lazy(() => import('../pages/admin/BoutiqueFiche'));
const Paiements = lazy(() => import('../pages/admin/Paiements'));
const Formules = lazy(() => import('../pages/admin/Formules'));
const ReglagesAdmin = lazy(() => import('../pages/admin/Reglages'));
const Emails = lazy(() => import('../pages/admin/Emails'));
const ProfilAdmin = lazy(() => import('../pages/admin/Profil'));

const Chargement = () => <div className="p-8 text-center text-stone-500">Chargement…</div>;

const AppRoutes = () => (
  <Suspense fallback={<Chargement />}>
    <Routes>
      <Route path="/app" element={<MonEspace />} />
      <Route element={<PlateformeLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/inscription" element={<Register />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />
        <Route path="/conditions-generales" element={<PageLegale page="conditions" />} />
        <Route path="/confidentialite" element={<PageLegale page="confidentialite" />} />
        <Route path="/confirmer-email" element={<ConfirmerEmail />} />
        <Route path="/reinitialiser-mot-de-passe" element={<ReinitialiserMotDePasse />} />
        <Route path="/reinitialiser-mot-de-passe/:jeton" element={<ReinitialiserMotDePasse />} />
      </Route>

      <Route path="/b/:slug" element={<VitrineLayout />}>
        <Route index element={<AccueilBoutique />} />
        <Route path="produits" element={<Produits />} />
        <Route path="produits/:produitSlug" element={<FicheProduit />} />
        <Route path="panier" element={<Panier />} />
        <Route path="commande" element={<Commande />} />
        <Route path="commande/confirmation" element={<Confirmation />} />
        <Route path="commandes" element={<MesCommandes />} />
        <Route path="suivi/:jeton" element={<Suivi />} />
        <Route path="*" element={<PageIntrouvable />} />
      </Route>

      <Route path="/dashboard" element={<RouteMarchand><DashboardLayout /></RouteMarchand>}>
        <Route index element={<TableauDeBord />} />
        <Route path="produits" element={<ProduitsMarchand />} />
        <Route path="produits/nouveau" element={<ProduitFormulaire />} />
        <Route path="produits/:id" element={<ProduitFormulaire />} />
        <Route path="categories" element={<Categories />} />
        <Route path="promotions" element={<Promotions />} />
        <Route path="commandes" element={<Commandes />} />
        <Route path="commandes/:id" element={<CommandeDetail />} />
        <Route path="clients" element={<Clients />} />
        <Route path="avis" element={<Avis />} />
        <Route path="reglages" element={<Reglages />} />
        <Route path="abonnement" element={<Abonnement />} />
        <Route path="profil" element={<Profil />} />
        <Route path="bloquee" element={<Bloquee />} />
      </Route>

      <Route path="/admin" element={<RouteAdmin><AdminLayout /></RouteAdmin>}>
        <Route index element={<Statistiques />} />
        <Route path="boutiques" element={<BoutiquesAdmin />} />
        <Route path="boutiques/:id" element={<BoutiqueFiche />} />
        <Route path="abonnements" element={<Paiements />} />
        <Route path="formules" element={<Formules />} />
        <Route path="reglages" element={<ReglagesAdmin />} />
        <Route path="emails" element={<Emails />} />
        <Route path="profil" element={<ProfilAdmin />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;
