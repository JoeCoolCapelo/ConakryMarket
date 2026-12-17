import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiChevronRight, FiShoppingBag, FiX } from 'react-icons/fi';
import BoutonInstaller from '../components/BoutonInstaller';
import { espaceDuRole } from '../routes/Gardes';
import { infosBoutique } from '../services/vitrine';
import { imageOptimisee } from '../utils/imageCloudinary';
import {
  extraireSlugBoutique, lireBoutiqueVendeur, lireBoutiquesVisitees, oublierBoutiqueVisitee,
} from '../utils/boutiquesVisitees';

// Le client colle (ou tape) le lien d'une boutique reçu par WhatsApp, SMS… : la boutique s'ouvre et
// s'ajoute à la liste. Pas de recherche par nom : seules les boutiques dont on a le lien sont accessibles.
const RetrouverBoutique = () => {
  const navigate = useNavigate();
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  const ouvrir = async (e) => {
    e.preventDefault();
    const slug = extraireSlugBoutique(saisie);
    if (!slug) {
      setErreur('Collez le lien de la boutique que vous avez reçu (il contient « /b/ »).');
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      await infosBoutique(slug, { silencieux: true });
      navigate(`/b/${slug}`); // la boutique s'ajoute à la liste en s'ouvrant
    } catch (err) {
      setErreur(err?.response?.status === 404
        ? 'Aucune boutique ne correspond à ce lien. Vérifiez-le auprès du vendeur.'
        : 'Impossible de vérifier ce lien pour le moment. Vérifiez votre connexion puis réessayez.');
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={ouvrir} noValidate className="bg-white rounded-2xl border border-stone-200 p-5">
      <label htmlFor="lien-boutique" className="block font-bold text-lg">Retrouver une boutique</label>
      <p className="text-sm text-stone-600 mt-1 mb-3">Collez ou tapez le lien de la boutique reçu du vendeur.</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="lien-boutique"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={saisie}
          onChange={(e) => { setSaisie(e.target.value); setErreur(null); }}
          placeholder="https://…/b/nom-de-la-boutique"
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? 'erreur-lien-boutique' : undefined}
          className="flex-1 min-w-0 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900"
        />
        <button type="submit" disabled={envoi} className="bg-primary text-white font-semibold text-sm px-6 py-3 rounded-full hover:opacity-90 disabled:opacity-60">
          Ouvrir
        </button>
      </div>
      {erreur && <p id="erreur-lien-boutique" role="alert" className="text-sm text-red-600 mt-2">{erreur}</p>}
    </form>
  );
};

const Pastille = ({ boutique }) => (boutique.logo_url ? (
  <img src={imageOptimisee(boutique.logo_url, 120)} alt="" className="w-12 h-12 rounded-full object-cover border border-stone-100 shrink-0" />
) : (
  <span aria-hidden="true" className="w-12 h-12 rounded-full bg-orange-100 text-orange-700 font-bold text-lg flex items-center justify-center shrink-0">
    {boutique.nom.trim().charAt(0).toUpperCase()}
  </span>
));

// Téléphone d'un vendeur : sa boutique, et seulement elle, même après déconnexion.
const EspaceVendeur = ({ boutique, connecte, role }) => (
  <section aria-labelledby="titre-ma-boutique" className="space-y-4">
    <h1 id="titre-ma-boutique" className="text-2xl font-bold">Ma boutique</h1>
    <Link to={`/b/${boutique.slug}`} className="flex items-center gap-4 bg-white rounded-2xl border border-stone-200 p-4">
      <Pastille boutique={boutique} />
      <span className="flex-1 min-w-0">
        <span className="block font-semibold truncate">{boutique.nom}</span>
        <span className="block text-sm text-stone-500">Voir ma boutique</span>
      </span>
      <FiChevronRight className="shrink-0 text-stone-400" aria-hidden="true" />
    </Link>
    <Link
      to={connecte ? espaceDuRole(role) : '/connexion'}
      className="block text-center bg-primary text-white font-semibold rounded-full py-3 hover:opacity-90"
    >
      {connecte ? 'Ouvrir mon tableau de bord' : 'Se connecter'}
    </Link>
  </section>
);

// Téléphone d'un client : uniquement les boutiques dont il a ouvert le lien, pour y revenir.
const EspaceClient = () => {
  const [boutiques, setBoutiques] = useState(lireBoutiquesVisitees);
  const retirer = (slug) => {
    oublierBoutiqueVisitee(slug);
    setBoutiques(lireBoutiquesVisitees());
  };

  return (
    <section aria-labelledby="titre-boutiques">
      <h1 id="titre-boutiques" className="text-2xl font-bold mb-1">Boutiques visitées</h1>
      <p className="text-sm text-stone-600 mb-4">Les boutiques dont vous avez ouvert le lien sur ce téléphone.</p>
      {boutiques.length === 0 ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center">
            <FiShoppingBag size={40} className="mx-auto text-stone-300 mb-3" aria-hidden="true" />
            <p className="font-semibold mb-1">Aucune boutique pour l'instant</p>
            <p className="text-sm text-stone-600">Ouvrez le lien d'une boutique, reçu par exemple sur WhatsApp, ou collez-le ci-dessous : elle s'ajoutera ici.</p>
          </div>
          <RetrouverBoutique />
        </div>
      ) : (
        <ul className="space-y-3">
          {boutiques.map((b) => (
            <li key={b.slug} className="flex items-center gap-2 bg-white rounded-2xl border border-stone-200 pr-2">
              <Link to={`/b/${b.slug}`} className="flex-1 min-w-0 flex items-center gap-4 p-4">
                <Pastille boutique={b} />
                <span className="flex-1 min-w-0 font-semibold truncate">{b.nom}</span>
                <FiChevronRight className="shrink-0 text-stone-400" aria-hidden="true" />
              </Link>
              <button
                type="button" onClick={() => retirer(b.slug)} aria-label={`Retirer ${b.nom} de la liste`}
                className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <FiX aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {boutiques.length > 0 && <div className="mt-6"><RetrouverBoutique /></div>}
    </section>
  );
};

// Page d'ouverture de l'application installée. Les commandes restent dans chaque boutique (onglet « Commandes »).
const MonEspace = () => {
  const { token, utilisateur } = useSelector((state) => state.auth);
  const connecte = !!(token && utilisateur);
  const boutiqueVendeur = lireBoutiqueVendeur();

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="bg-white border-b border-stone-100">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <img src="/icones/icone-192.png" alt="" className="w-9 h-9 rounded-xl" />
          <span className="font-bold text-lg">ConakryMarket</span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-6 space-y-8">
        {boutiqueVendeur
          ? <EspaceVendeur boutique={boutiqueVendeur} connecte={connecte} role={utilisateur?.role} />
          : <EspaceClient />}
        <div className="text-center">
          <BoutonInstaller className="text-primary underline underline-offset-4 py-2" />
        </div>
      </main>

      {/* Discret : un vendeur qui installe l'appli sur un nouveau téléphone doit pouvoir s'identifier. */}
      {!boutiqueVendeur && (
        <footer className="py-4 text-center text-xs text-stone-400">
          <Link to="/connexion" className="hover:text-stone-600 underline underline-offset-2">Vous êtes vendeur ?</Link>
        </footer>
      )}
    </div>
  );
};

export default MonEspace;
