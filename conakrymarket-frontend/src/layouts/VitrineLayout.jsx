import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useMatch, useParams } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';
import EnTeteBoutique from '../components/vitrine/EnTeteBoutique';
import PiedBoutique from '../components/vitrine/PiedBoutique';
import OngletsVitrine from '../components/vitrine/OngletsVitrine';
import BoutonWhatsApp from '../components/vitrine/BoutonWhatsApp';
import BarreProprietaire from '../components/navigation/BarreProprietaire';
import { useMaBoutique } from '../hooks/useMaBoutique';
import Indisponible from '../pages/vitrine/Indisponible';
import { BoutiqueContext } from '../hooks/useBoutique';
import { texteSurCouleur, couleurTexteSurClair } from '../utils/contraste';
import * as vitrine from '../services/vitrine';
import { imageOptimisee } from '../utils/imageCloudinary';
import { retenirBoutique } from '../utils/derniereBoutique';
import { retenirBoutiqueVisitee } from '../utils/boutiquesVisitees';

const COULEUR_PAR_DEFAUT = '#EA580C';

const Message = ({ titre, texte }) => (
  <div className="min-h-screen flex flex-col items-center justify-center text-center px-4 bg-background">
    <h1 className="text-2xl font-black text-accent-dark mb-2">{titre}</h1>
    {texte && <p className="text-gray-600">{texte}</p>}
  </div>
);

// Charge les informations de la boutique une fois, les fournit par contexte (useBoutique) et pose sa couleur.
const VitrineLayout = () => {
  const { slug } = useParams();
  const [infos, setInfos] = useState(null);
  const [erreur, setErreur] = useState(null); // 'introuvable' | 'autre'
  const surSuivi = !!useMatch('/b/:slug/suivi/*');
  const estProprietaire = useMaBoutique() === slug;

  const charger = useCallback(async () => {
    try {
      const donnees = await vitrine.infosBoutique(slug, { silencieux: true });
      setInfos(donnees);
      // Retenue pour l'accueil public, qui ne montrera que cette boutique.
      if (donnees?.disponible) {
        retenirBoutique(slug);
        // Et pour « Mon espace » de l'application installée.
        retenirBoutiqueVisitee({ slug, nom: donnees.boutique?.nom, logo_url: donnees.boutique?.logo_url });
      }
      setErreur(null);
    } catch (e) {
      setErreur(e?.response?.status === 404 ? 'introuvable' : 'autre');
    }
  }, [slug]);

  useEffect(() => {
    setInfos(null);
    setErreur(null);
    charger();
  }, [charger]);

  const nomBoutique = infos?.boutique?.nom;
  const logoBoutique = infos?.boutique?.logo_url;
  useEffect(() => {
    if (!nomBoutique) return undefined;
    const titreAvant = document.title;
    const icone = document.querySelector('link[rel="icon"]');
    const iconeAvant = icone?.getAttribute('href');
    const typeAvant = icone?.getAttribute('type');
    document.title = nomBoutique;
    if (icone && logoBoutique) {
      icone.setAttribute('href', imageOptimisee(logoBoutique, 64));
      icone.removeAttribute('type');
    }
    return () => {
      document.title = titreAvant;
      if (icone && iconeAvant) icone.setAttribute('href', iconeAvant);
      if (icone && typeAvant) icone.setAttribute('type', typeAvant);
    };
  }, [nomBoutique, logoBoutique]);

  const valeur = useMemo(() => (infos ? { slug, ...infos, recharger: charger } : null), [slug, infos, charger]);

  if (erreur === 'introuvable') return <Message titre="Boutique introuvable" texte="Cette adresse ne correspond à aucune boutique." />;
  if (erreur) return <Message titre="Boutique momentanément inaccessible" texte="Veuillez réessayer dans quelques instants." />;
  if (!valeur) return <div className="min-h-screen flex items-center justify-center text-stone-500">Chargement…</div>;

  const { boutique, disponible, afficher_mention, en_preparation } = infos;
  const couleur = boutique.couleur_principale || COULEUR_PAR_DEFAUT;

  return (
    <BoutiqueContext.Provider value={valeur}>
      <div data-vitrine className="flex flex-col min-h-screen bg-background font-vitrine" style={{ '--couleur-boutique': couleur, '--couleur-boutique-texte': couleurTexteSurClair(couleur), '--texte-sur-boutique': texteSurCouleur(couleur) }}>
        {estProprietaire && <BarreProprietaire />}
        <EnTeteBoutique slug={slug} boutique={boutique} />
        <main className="flex-grow">
          <ErrorBoundary>{disponible || surSuivi ? <Outlet /> : <Indisponible enPreparation={!!en_preparation} estProprietaire={estProprietaire} />}</ErrorBoundary>
        </main>
        <PiedBoutique boutique={boutique} afficherMention={afficher_mention} />
        <BoutonWhatsApp numero={boutique.whatsapp} nomBoutique={boutique.nom} />
        <OngletsVitrine slug={slug} whatsapp={boutique.whatsapp} nomBoutique={boutique.nom} />
      </div>
    </BoutiqueContext.Provider>
  );
};

export default VitrineLayout;
