import React from 'react';
import { Outlet } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';

// Coquille de l'espace marchand ; la navigation latérale arrive avec les pages (tâches suivantes).
const DashboardLayout = () => (
  <div className="min-h-screen bg-background">
    <main className="p-4 md:p-8">
      <ErrorBoundary>
        <Outlet />
      </ErrorBoundary>
    </main>
  </div>
);

export default DashboardLayout;
