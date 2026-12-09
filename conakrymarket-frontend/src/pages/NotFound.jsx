import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const NotFound = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-background px-4">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-center"
    >
      <p className="text-6xl font-bold text-primary mb-4">404</p>
      <h1 className="text-2xl font-bold text-accent-dark mb-2">Page introuvable</h1>
      <p className="text-stone-600 mb-6">La page que vous cherchez n'existe pas ou a été déplacée.</p>
      <Link to="/" className="inline-block bg-primary hover:bg-primary-dark text-white font-semibold px-6 py-3 rounded-lg transition-colors">
        Retour à l'accueil
      </Link>
    </motion.div>
  </div>
);

export default NotFound;
