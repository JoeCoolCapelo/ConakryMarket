require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const errorHandler = require('./src/middlewares/errorHandler');

const authRoutes = require('./src/routes/auth');
const produitRoutes = require('./src/routes/produits');
const commandeRoutes = require('./src/routes/commandes');
const avisRoutes = require('./src/routes/avis');
const dashboardRoutes = require('./src/routes/dashboard');
const adminRoutes = require('./src/routes/admin');
const abonnementRoutes = require('./src/routes/abonnements');
const { verifierAbonnements } = require('./src/controllers/abonnementController');
const cron = require('node-cron');

const app = express();

const path = require('path');

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/produits', produitRoutes);
app.use('/api/commandes', commandeRoutes);
app.use('/api/avis', avisRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/abonnements', abonnementRoutes);

// ─── CRON: Vérification abonnements toutes les heures ───────────────────────────
verifierAbonnements(); // Au démarrage
cron.schedule('0 * * * *', () => {
  console.log('[CRON] Vérification des abonnements...');
  verifierAbonnements();
});

const db = require('./src/config/db');

// Route publique pour les statistiques de la home page
app.get('/api/stats', async (req, res) => {
  try {
    const totalUsersResult = await db.query("SELECT COUNT(*) FROM clients WHERE role = 'client'");
    const totalProduitsResult = await db.query("SELECT COUNT(*) FROM produits WHERE actif = true");
    const totalCommandesResult = await db.query("SELECT COUNT(*) FROM commandes WHERE statut = 'livré'");
    const totalVendeursResult = await db.query("SELECT COUNT(*) FROM clients WHERE role = 'vendeur'");

    res.json({ 
      totalUsers: parseInt(totalUsersResult.rows[0].count, 10) || 0, 
      totalProduits: parseInt(totalProduitsResult.rows[0].count, 10) || 0, 
      totalCommandes: parseInt(totalCommandesResult.rows[0].count, 10) || 0, 
      totalVendeurs: parseInt(totalVendeursResult.rows[0].count, 10) || 0 
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
