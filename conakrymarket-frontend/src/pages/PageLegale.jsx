import React, { useEffect, useState } from 'react';
import TexteLegal from '../components/TexteLegal';
import { pageLegale } from '../services/plateforme';

// Conditions générales ou politique de confidentialité : texte réglé par l'admin (Réglages → Pages légales).
const PageLegale = ({ page }) => {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    // Arrivée depuis le pied de page : on repart du haut, sans le défilement doux du site.
    window.scrollTo?.({ top: 0, left: 0, behavior: 'instant' });
    setDonnees(null);
    setErreur(false);
    pageLegale(page)
      .then((d) => actif && setDonnees(d))
      .catch(() => actif && setErreur(true));
    return () => { actif = false; };
  }, [page]);

  useEffect(() => {
    if (donnees?.titre) document.title = `${donnees.titre} — ConakryMarket`;
  }, [donnees]);

  return (
    <div className="bg-white">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-28 pb-20">
        {erreur && <p role="alert" className="text-center text-red-700">Impossible de charger cette page. Réessayez dans un instant.</p>}
        {!erreur && !donnees && <p className="text-center text-gray-500">Chargement…</p>}
        {donnees && (
          <>
            <h1 className="text-3xl sm:text-4xl font-black text-accent-dark mb-8">{donnees.titre}</h1>
            <TexteLegal texte={donnees.texte} />
          </>
        )}
      </article>
    </div>
  );
};

export default PageLegale;
