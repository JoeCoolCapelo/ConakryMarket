import React from 'react';
import { FiClock, FiMail, FiMapPin, FiPhone } from 'react-icons/fi';
import { FaFacebookF, FaInstagram, FaTiktok } from 'react-icons/fa';
import LienTelephone from '../LienTelephone';
import BoutonInstaller from '../BoutonInstaller';

const RESEAUX = [
  { cle: 'facebook_url', nom: 'Facebook', Icone: FaFacebookF },
  { cle: 'instagram_url', nom: 'Instagram', Icone: FaInstagram },
  { cle: 'tiktok_url', nom: 'TikTok', Icone: FaTiktok },
];

// Seuls les liens https s'affichent (le serveur les vérifie déjà : défense en profondeur).
const lienSur = (url) => typeof url === 'string' && url.startsWith('https://');

const PiedBoutique = ({ boutique, afficherMention }) => {
  const reseaux = RESEAUX.filter(({ cle }) => lienSur(boutique?.[cle]));
  return (
    <footer className="bg-accent-dark text-gray-300 mt-24 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="max-w-7xl mx-auto px-6 py-16 grid gap-10 sm:grid-cols-2">
        <div>
          <p className="font-titre-vitrine text-2xl font-semibold text-white mb-3">{boutique?.nom}</p>
          {boutique?.description && <p className="text-sm leading-relaxed text-gray-400 max-w-md">{boutique.description}</p>}
          {reseaux.length > 0 && (
            <ul aria-label="Réseaux sociaux" className="mt-6 flex gap-3">
              {reseaux.map(({ cle, nom, Icone }) => (
                <li key={cle}>
                  <a
                    href={boutique[cle]} target="_blank" rel="noopener noreferrer" aria-label={`${boutique.nom} sur ${nom}`}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white hover:text-accent-dark transition-colors"
                  >
                    <Icone aria-hidden="true" size={16} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3 text-sm">
          {boutique?.telephone && (
            <p className="flex items-center gap-2">
              <FiPhone aria-hidden="true" /> <LienTelephone numero={boutique.telephone} className="hover:text-white underline-offset-4 hover:underline" />
            </p>
          )}
          {boutique?.email_contact && (
            <p className="flex items-center gap-2">
              <FiMail aria-hidden="true" /> <a href={`mailto:${boutique.email_contact}`} className="hover:text-white underline-offset-4 hover:underline">{boutique.email_contact}</a>
            </p>
          )}
          {(boutique?.adresse || boutique?.ville) && (
            <p className="flex items-center gap-2"><FiMapPin aria-hidden="true" /> {[boutique.adresse, boutique.ville].filter(Boolean).join(', ')}</p>
          )}
          {boutique?.horaires && (
            <p className="flex items-start gap-2"><FiClock aria-hidden="true" className="mt-0.5 shrink-0" /> <span className="whitespace-pre-line">{boutique.horaires}</span></p>
          )}
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center">
        <BoutonInstaller className="text-sm text-white/90 hover:text-white underline underline-offset-4 py-2" />
      </div>
      {afficherMention && (
        <div className="border-t border-white/10 py-6 text-center text-xs text-gray-500">Propulsé par ConakryMarket</div>
      )}
    </footer>
  );
};

export default PiedBoutique;
