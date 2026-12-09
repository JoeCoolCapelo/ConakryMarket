import React from 'react';
import { Outlet } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';

// Coquille de la vitrine ; la Task 3 y ajoute l'en-tête, le pied de page et la couleur de la boutique.
const VitrineLayout = () => (
  <div className="flex flex-col min-h-screen bg-background" style={{ '--couleur-boutique': '#EA580C' }}>
    <main className="flex-grow">
      <ErrorBoundary>
        <Outlet />
      </ErrorBoundary>
    </main>
  </div>
);

export default VitrineLayout;
