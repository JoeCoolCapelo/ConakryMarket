import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiMenu, FiX } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import { useMaBoutique } from '../hooks/useMaBoutique';
import { espaceDuRole } from '../routes/Gardes';
import { motion, AnimatePresence } from 'framer-motion';

// Navbar de la plateforme (pas de panier : le panier appartient à la vitrine de chaque boutique).
const LIENS = [
  { href: '/', libelle: 'Accueil' },
  { href: '/#comment-ca-marche', libelle: 'Comment ça marche' },
  { href: '/#tarifs', libelle: 'Tarifs' },
  { href: '/#faq', libelle: 'FAQ' },
];

const Navbar = () => {
  const { utilisateur, isAuthenticated, deconnexion } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const espace = espaceDuRole(utilisateur?.role);
  const surFondSombre = !scrolled && location.pathname === '/';
  const maBoutique = useMaBoutique();
  // Liens texte : clairs sur le fond sombre de l'accueil, gris sur la barre blanche.
  const couleurLien = surFondSombre ? 'text-white/90 hover:text-white' : 'text-gray-600 hover:text-primary';

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5 }}
      className={`fixed w-full z-50 transition-all duration-300 ${scrolled || location.pathname !== '/' ? 'bg-white/80 backdrop-blur-xl border-b border-gray-100 shadow-sm py-2' : 'bg-transparent py-4'}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-14">
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-2 group">
              <motion.div
                whileHover={{ rotate: 5, scale: 1.05 }}
                className="w-10 h-10 rounded-xl overflow-hidden shadow-md border border-gray-100"
              >
                <img src="/logo.jpg" alt="ConakryMarket Logo" className="w-full h-full object-cover" />
              </motion.div>
              <span className={`font-black text-xl tracking-tight hidden sm:block group-hover:text-primary transition-colors ${surFondSombre ? 'text-white' : 'text-gray-900'}`}>
                Conakry<span className="text-primary">Market</span>
              </span>
            </Link>
          </div>

          <div className="hidden lg:flex items-center space-x-6">
            {LIENS.map((lien) => (
              <a key={lien.href} href={lien.href} className={`${couleurLien} transition-colors font-bold text-xs tracking-wide uppercase`}>{lien.libelle}</a>
            ))}
          </div>

          <div className="hidden lg:flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                {maBoutique && (
                  <Link to={`/b/${maBoutique}`} className={`${couleurLien} transition-colors font-bold text-sm`}>Ma boutique</Link>
                )}
                <Link to={espace}>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="bg-primary text-white px-5 py-2 rounded-full font-bold text-sm transition-colors shadow-md shadow-primary/30"
                  >
                    Mon espace
                  </motion.button>
                </Link>
                <button onClick={deconnexion} className={`${surFondSombre ? 'text-white/90' : 'text-gray-600'} hover:text-red-600 transition-colors font-bold text-sm`}>Déconnexion</button>
              </>
            ) : (
              <>
                {/* Les clients n'ont pas de compte : leur espace liste les boutiques ouvertes sur ce téléphone. */}
                <Link to="/app" className={`${couleurLien} transition-colors font-bold text-sm`}>Espace client</Link>
                <Link to="/connexion" className={`${couleurLien} transition-colors font-bold text-sm`}>Espace vendeur</Link>
                <Link to="/inscription">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`px-5 py-2 rounded-full font-bold text-sm transition-colors shadow-md ${surFondSombre ? 'bg-white text-gray-900 hover:bg-gray-100' : 'bg-gray-900 hover:bg-black text-white'}`}
                  >
                    Créer ma boutique
                  </motion.button>
                </Link>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-4">
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} className="p-2 text-gray-900 focus:outline-none bg-gray-100 rounded-full">
              {isMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white/95 backdrop-blur-xl border-t border-gray-100 overflow-hidden"
          >
            <div className="px-4 pt-4 pb-8 space-y-2">
              {LIENS.map((lien) => (
                <a key={lien.href} href={lien.href} className="block px-4 py-3 text-lg font-bold text-gray-900 hover:bg-gray-50 rounded-xl">{lien.libelle}</a>
              ))}

              {isAuthenticated ? (
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <div className="px-4 mb-4">
                    <p className="text-sm text-gray-500 font-medium uppercase tracking-wider">Compte</p>
                    <p className="font-bold text-gray-900 text-lg mt-1">{utilisateur?.nom}</p>
                  </div>
                  <Link to={espace} className="block text-center px-4 py-3.5 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/30">Mon espace</Link>
                  {maBoutique && (
                    <Link to={`/b/${maBoutique}`} className="block text-center px-4 py-3.5 mt-2 bg-gray-100 text-gray-900 rounded-xl font-bold">Ma boutique</Link>
                  )}
                  <button onClick={deconnexion} className="block w-full text-left px-4 py-3 mt-2 text-base font-bold text-red-600 hover:bg-red-50 rounded-xl">Déconnexion</button>
                </div>
              ) : (
                <div className="pt-6 mt-6 border-t border-gray-100 flex flex-col gap-3">
                  <Link to="/app" className="block text-center px-4 py-3.5 bg-gray-100 text-gray-900 rounded-xl font-bold">Espace client</Link>
                  <Link to="/connexion" className="block text-center px-4 py-3.5 bg-gray-100 text-gray-900 rounded-xl font-bold">Espace vendeur</Link>
                  <Link to="/inscription" className="block text-center px-4 py-3.5 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/30">Créer ma boutique</Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;
