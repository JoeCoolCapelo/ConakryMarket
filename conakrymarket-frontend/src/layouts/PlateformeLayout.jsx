import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ErrorBoundary from '../components/ErrorBoundary';

// Pages en plein écran, sans barre du haut ni pied de page (leur carte a déjà le logo et le retour à l'accueil).
const PAGES_SEULES = ['/connexion', '/inscription'];

const PlateformeLayout = () => {
  const { pathname } = useLocation();
  const seule = PAGES_SEULES.includes(pathname);
  return (
    <div className="flex flex-col min-h-screen">
      {!seule && <Navbar />}
      <main className={`flex-grow ${seule ? '' : 'pt-16'}`}>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      {!seule && <Footer />}
    </div>
  );
};

export default PlateformeLayout;
