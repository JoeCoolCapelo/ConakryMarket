import React, { useEffect, useState } from 'react';
import * as plateforme from '../services/plateforme';
import { Link } from 'react-router-dom';
import { FiFacebook, FiTwitter, FiInstagram, FiMail, FiPhone, FiMapPin } from 'react-icons/fi';
import BoutonInstaller from './BoutonInstaller';

// « +224620112233 » → « +224 620 11 22 33 » ; tout autre format est affiché tel quel.
const formaterTelephone = (t) => {
  const m = /^\+224(\d{3})(\d{2})(\d{2})(\d{2})$/.exec(t);
  return m ? `+224 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : t;
};

const Footer = () => {
  // Contact réglé par l'admin (Réglages → Contact du site) ; une ligne vide est masquée.
  const [contact, setContact] = useState(null);
  useEffect(() => {
    let actif = true;
    plateforme.contact().then((d) => actif && setContact(d)).catch(() => {});
    return () => { actif = false; };
  }, []);
  const aContact = !!(contact && (contact.adresse || contact.telephone || contact.email));

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm border border-gray-100">
                <img src="/logo.jpg" alt="ConakryMarket Logo" className="w-full h-full object-cover" />
              </div>
              <span className="font-bold text-xl text-accent-dark">
                Conakry<span className="text-primary">Market</span>
              </span>
            </Link>
            <p className="text-gray-500 text-sm leading-relaxed">
              La plateforme qui permet aux commerçants de Guinée de créer leur boutique en ligne et de recevoir leurs commandes sur WhatsApp.
            </p>
            <div className="flex gap-4 pt-2">
              <a href="#" className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-500 hover:bg-primary hover:text-white transition-all"><FiFacebook size={20} /></a>
              <a href="#" className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-500 hover:bg-primary hover:text-white transition-all"><FiTwitter size={20} /></a>
              <a href="#" className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-500 hover:bg-primary hover:text-white transition-all"><FiInstagram size={20} /></a>
            </div>
          </div>

          {/* Liens rapides */}
          <div>
            <h3 className="font-bold text-lg text-accent-dark mb-4">Liens rapides</h3>
            <ul className="space-y-3">
              <li><Link to="/" className="text-gray-500 hover:text-primary transition-colors">Accueil</Link></li>
              <li><Link to="/app" className="text-gray-500 hover:text-primary transition-colors">Espace client</Link></li>
              <li><Link to="/connexion" className="text-gray-500 hover:text-primary transition-colors">Espace vendeur</Link></li>
              <li><Link to="/inscription" className="text-gray-500 hover:text-primary transition-colors">Créer ma boutique</Link></li>
              <li><Link to="/mot-de-passe-oublie" className="text-gray-500 hover:text-primary transition-colors">Mot de passe oublié</Link></li>
            </ul>
          </div>

          {/* Découvrir */}
          <div>
            <h3 className="font-bold text-lg text-accent-dark mb-4">Découvrir</h3>
            <ul className="space-y-3">
              <li><a href="/#comment-ca-marche" className="text-gray-500 hover:text-primary transition-colors">Comment ça marche</a></li>
              <li><a href="/#tarifs" className="text-gray-500 hover:text-primary transition-colors">Tarifs</a></li>
              <li><a href="/#faq" className="text-gray-500 hover:text-primary transition-colors">Questions fréquentes</a></li>
            </ul>
          </div>

          {/* Contact */}
          {aContact && (
            <div>
              <h3 className="font-bold text-lg text-accent-dark mb-4">Contact</h3>
              <ul className="space-y-4">
                {contact.adresse && (
                  <li className="flex items-start gap-3">
                    <FiMapPin className="text-primary mt-1 shrink-0" size={18} aria-hidden="true" />
                    <span className="text-gray-500">{contact.adresse}</span>
                  </li>
                )}
                {contact.telephone && (
                  <li className="flex items-center gap-3">
                    <FiPhone className="text-primary shrink-0" size={18} aria-hidden="true" />
                    <a href={`tel:${contact.telephone}`} className="text-gray-500 hover:text-primary transition-colors">{formaterTelephone(contact.telephone)}</a>
                  </li>
                )}
                {contact.email && (
                  <li className="flex items-center gap-3">
                    <FiMail className="text-primary shrink-0" size={18} aria-hidden="true" />
                    <a href={`mailto:${contact.email}`} className="text-gray-500 hover:text-primary transition-colors break-all">{contact.email}</a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-gray-400 text-sm">
            &copy; {new Date().getFullYear()} ConakryMarket. Tous droits réservés.
          </p>
          <div className="flex gap-4 text-sm text-gray-500">
            <Link to="/conditions-generales" className="hover:text-primary transition-colors">Conditions générales</Link>
            <Link to="/confidentialite" className="hover:text-primary transition-colors">Confidentialité</Link>
            <BoutonInstaller libelle="Installer l'appli" className="text-primary hover:underline" />
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
