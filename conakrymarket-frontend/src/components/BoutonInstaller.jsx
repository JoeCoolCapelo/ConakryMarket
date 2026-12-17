import React, { useEffect, useState } from 'react';
import { FiDownload, FiShare, FiX } from 'react-icons/fi';
import { lancerInstallation, modeInstallation, sAbonner } from '../utils/installation';

// Bouton « Installer ConakryMarket » : fenêtre d'installation sur Android, geste expliqué sur iPhone.
// Rien ne s'affiche si l'appli est déjà installée ou si le navigateur ne permet pas l'installation.
const BoutonInstaller = ({ className = '', libelle = 'Installer ConakryMarket' }) => {
  const [mode, setMode] = useState(modeInstallation);
  const [aideIOS, setAideIOS] = useState(false);

  useEffect(() => sAbonner(() => setMode(modeInstallation())), []);

  if (!mode) return null;

  const installer = () => {
    if (mode === 'ios') setAideIOS(true);
    else lancerInstallation();
  };

  return (
    <>
      <button type="button" onClick={installer} className={`inline-flex items-center justify-center gap-2 font-semibold ${className}`}>
        <FiDownload aria-hidden="true" /> {libelle}
      </button>
      {aideIOS && (
        <div role="dialog" aria-modal="true" aria-labelledby="titre-aide-ios" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4" onClick={() => setAideIOS(false)}>
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-stone-800" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setAideIOS(false)} aria-label="Fermer" className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100">
              <FiX size={20} aria-hidden="true" />
            </button>
            <img src="/icones/icone-192.png" alt="" className="w-14 h-14 rounded-2xl border border-stone-100 mb-3" />
            <h2 id="titre-aide-ios" className="text-lg font-bold mb-3">Installer ConakryMarket</h2>
            <ol className="space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center font-bold">1</span>
                <span>Touchez <FiShare className="inline -mt-1 mx-0.5 text-[#007AFF]" aria-label="Partager" /> en bas de Safari.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center font-bold">2</span>
                <span>Choisissez « Sur l'écran d'accueil ».</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center font-bold">3</span>
                <span>Touchez « Ajouter ».</span>
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
};

export default BoutonInstaller;
