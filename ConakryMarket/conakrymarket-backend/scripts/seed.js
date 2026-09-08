require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  user: process.env.PGUSER || 'postgres',
  host: process.env.PGHOST || 'localhost',
  database: process.env.PGDATABASE || 'cm_db',
  password: process.env.PGPASSWORD || '1234',
  port: process.env.PGPORT || 5432,
});

// Catégories autorisées par le schéma
const categories = ['Électronique', 'Vêtements', 'Alimentation', 'Équipement agricole'];

const categoryImages = {
  'Électronique': [
    'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80',
    'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&q=80',
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
  ],
  'Vêtements': [
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80',
    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=80',
    'https://images.unsplash.com/photo-1550639525-c97d455acf70?w=800&q=80',
  ],
  'Alimentation': [
    'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&q=80',
    'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?w=800&q=80',
    'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?w=800&q=80',
  ],
  'Équipement agricole': [
    'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=800&q=80',
    'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&q=80',
  ],
};

const getImage = (categorie) => {
  const imgs = categoryImages[categorie] || categoryImages['Alimentation'];
  return imgs[Math.floor(Math.random() * imgs.length)];
};

const villes = ['Conakry', 'Kindia', 'Kankan', 'Labé', 'Mamou', 'Nzérékoré'];

const nomsVendeurs = [
  { nom: 'Mamadou Traoré', email: 'mamadou.traore@gmail.com', telephone: '621100001' },
  { nom: 'Aminata Bah', email: 'aminata.bah@gmail.com', telephone: '621100002' },
  { nom: 'Boubacar Diallo', email: 'boubacar.diallo@gmail.com', telephone: '621100003' },
  { nom: 'Fatoumata Sow', email: 'fatoumata.sow@gmail.com', telephone: '621100004' },
  { nom: 'Ibrahim Camara', email: 'ibrahim.camara@gmail.com', telephone: '621100005' },
  { nom: 'Mariama Barry', email: 'mariama.barry@gmail.com', telephone: '621100006' },
  { nom: 'Sékou Condé', email: 'sekou.conde@gmail.com', telephone: '621100007' },
  { nom: 'Kadiatou Touré', email: 'kadiatou.toure@gmail.com', telephone: '621100008' },
  { nom: 'Lansana Keita', email: 'lansana.keita@gmail.com', telephone: '621100009' },
  { nom: 'Djénéba Sylla', email: 'djeneba.sylla@gmail.com', telephone: '621100010' },
];

const nomsClients = [
  { nom: 'Alpha Diaby', email: 'alpha.diaby@gmail.com', telephone: '622200001' },
  { nom: 'Hawa Baldé', email: 'hawa.balde@gmail.com', telephone: '622200002' },
  { nom: 'Moussa Kouyaté', email: 'moussa.kouyate@gmail.com', telephone: '622200003' },
  { nom: 'Oumou Konaté', email: 'oumou.konate@gmail.com', telephone: '622200004' },
  { nom: 'Mamadou Bangoura', email: 'mamadou.bangoura@gmail.com', telephone: '622200005' },
  { nom: 'Fanta Doumbouya', email: 'fanta.doumbouya@gmail.com', telephone: '622200006' },
  { nom: 'Oumar Guilavogui', email: 'oumar.guilavogui@gmail.com', telephone: '622200007' },
  { nom: 'Nènè Kourouma', email: 'nene.kourouma@gmail.com', telephone: '622200008' },
  { nom: 'Souleymane Fofana', email: 'souleymane.fofana@gmail.com', telephone: '622200009' },
  { nom: 'Rougui Diallo', email: 'rougui.diallo@gmail.com', telephone: '622200010' },
  { nom: 'Aboubacar Millimono', email: 'aboubacar.millimono@gmail.com', telephone: '622200011' },
  { nom: 'Salématou Bah', email: 'salemantou.bah@gmail.com', telephone: '622200012' },
  { nom: 'Thierno Diallo', email: 'thierno.diallo@gmail.com', telephone: '622200013' },
  { nom: 'Safiatou Camara', email: 'safiatou.camara@gmail.com', telephone: '622200014' },
  { nom: 'Ibrahima Sory Barry', email: 'ibrahima.barry@gmail.com', telephone: '622200015' },
];

const nomsProduitsParCat = {
  'Électronique': [
    ['Téléphone Samsung Galaxy A54', 650000],
    ['Écouteurs Bluetooth sans fil', 120000],
    ['Chargeur rapide 65W', 75000],
    ['Tablette Android 10"', 850000],
    ['Casque audio Sony', 250000],
    ['Clé USB 64Go', 45000],
    ['Souris sans fil Logitech', 80000],
    ['Ventilateur USB de bureau', 35000],
    ['Ampoule LED 20W', 25000],
    ['Multiprise parafoudre 6 prises', 95000],
  ],
  'Vêtements': [
    ['Boubou brodé homme grand modèle', 300000],
    ['Robe Bazin femme 2 pièces', 250000],
    ['Tissu Lépi traditionnel 5m', 150000],
    ['Sandales en cuir artisanales', 85000],
    ['Sac à main tressé femme', 120000],
    ['Chemise batik homme', 95000],
    ['Pagne wax hollandais 6 yards', 200000],
    ['Casquette brodée personnalisée', 45000],
    ['Ceinture cuir homme', 55000],
    ['Chaussures Derby cuir homme', 280000],
  ],
  'Alimentation': [
    ['Riz local sac 50kg', 350000],
    ['Huile d\'arachide bidon 20L', 250000],
    ['Café Nescafé 200g', 65000],
    ['Sucre en poudre sac 5kg', 75000],
    ['Farine de mil sac 10kg', 95000],
    ['Tomates fraîches caisse 15kg', 85000],
    ['Piment séché sac 1kg', 35000],
    ['Arachides grillées sac 5kg', 60000],
    ['Lait en poudre boite 900g', 120000],
    ['Thé vert Gunpowder 500g', 45000],
  ],
  'Équipement agricole': [
    ['Houe artisanale manche long', 45000],
    ['Arrosoir galvanisé 10L', 55000],
    ['Machette Solingen acier inox', 75000],
    ['Brouette tout terrain grande capacité', 250000],
    ['Semences de maïs certifiées 5kg', 85000],
    ['Pompe à eau solaire portable', 850000],
    ['Filet anti-insectes 2m×10m', 95000],
    ['Pelle longue manche acier', 65000],
    ['Binette fer forgé', 40000],
    ['Tuyau d\'arrosage 25m', 120000],
  ],
};

// Statuts commandes autorisés par le schéma
const statuts_commande = ['livré', 'livré', 'livré', 'en_attente', 'en_attente', 'annulé'];

async function seed() {
  const client = await pool.connect();

  try {
    console.log('\n🚀 Démarrage du seeding...\n');
    await client.query('BEGIN');

    const motDePasse = await bcrypt.hash('password123', 10);

    // ─── 1. ADMIN ───────────────────────────────────────────────────────────
    console.log('👤 Création de l\'admin...');
    await client.query(`
      INSERT INTO clients (uid, nom, email, telephone, mot_de_passe, role, ville)
      VALUES ('uid_admin_001', 'Admin ConakryMarket', 'admin@conakrymarket.gn', '620000000', $1, 'admin', 'Conakry')
      ON CONFLICT (email) DO NOTHING
    `, [motDePasse]);

    // ─── 2. VENDEURS ────────────────────────────────────────────────────────
    console.log('🏪 Création des vendeurs...');
    const vendeurUids = [];
    for (let i = 0; i < nomsVendeurs.length; i++) {
      const v = nomsVendeurs[i];
      const uid = `uid_vendeur_${String(i + 1).padStart(3, '0')}`;
      vendeurUids.push(uid);
      const ville = villes[i % villes.length];
      await client.query(`
        INSERT INTO clients (uid, nom, email, telephone, mot_de_passe, role, ville, statut_abonnement, date_fin_abonnement)
        VALUES ($1, $2, $3, $4, $5, 'vendeur', $6, 'actif', NOW() + INTERVAL '30 days')
        ON CONFLICT (email) DO NOTHING
      `, [uid, v.nom, v.email, v.telephone, motDePasse, ville]);
    }

    // ─── 3. CLIENTS ─────────────────────────────────────────────────────────
    console.log('🧑 Création des clients...');
    const clientUids = [];
    for (let i = 0; i < nomsClients.length; i++) {
      const c = nomsClients[i];
      const uid = `uid_client_${String(i + 1).padStart(3, '0')}`;
      clientUids.push(uid);
      const ville = villes[i % villes.length];
      await client.query(`
        INSERT INTO clients (uid, nom, email, telephone, mot_de_passe, role, ville)
        VALUES ($1, $2, $3, $4, $5, 'client', $6)
        ON CONFLICT (email) DO NOTHING
      `, [uid, c.nom, c.email, c.telephone, motDePasse, ville]);
    }

    // ─── 4. ABONNEMENTS ─────────────────────────────────────────────────────
    console.log('💳 Création des abonnements...');
    for (let i = 0; i < vendeurUids.length; i++) {
      const type = i % 2 === 0 ? 'mensuel' : 'annuel';
      const montant = type === 'mensuel' ? 50000 : 500000;
      const dateDebut = new Date();
      const dateFin = new Date();
      if (type === 'mensuel') dateFin.setMonth(dateFin.getMonth() + 1);
      else dateFin.setFullYear(dateFin.getFullYear() + 1);

      await client.query(`
        INSERT INTO abonnements (vendeur_uid, type, montant, statut, date_debut, date_fin, mode_paiement)
        VALUES ($1, $2, $3, 'actif', $4, $5, 'Orange Money')
      `, [vendeurUids[i], type, montant, dateDebut, dateFin]);
    }

    // ─── 5. PRODUITS ────────────────────────────────────────────────────────
    console.log('📦 Création des produits...');
    const produitPids = [];
    let produitIndex = 1;
    for (const cat of categories) {
      const nomsEtPrix = nomsProduitsParCat[cat];
      for (let j = 0; j < nomsEtPrix.length; j++) {
        const [nomP, prix] = nomsEtPrix[j];
        const pid = `prod_${String(produitIndex).padStart(4, '0')}`;
        produitPids.push({ pid, categorie: cat, prix, nom: nomP });
        const vendeurUid = vendeurUids[produitIndex % vendeurUids.length];
        const stock = Math.floor(Math.random() * 80) + 5;
        const image = getImage(cat);
        await client.query(`
          INSERT INTO produits (pid, nom, description, prix, categorie, stock, images, vendeur_uid, actif)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
          ON CONFLICT (pid) DO NOTHING
        `, [pid, nomP, `${nomP} de qualité supérieure, disponible immédiatement.`, prix, cat, stock, [image], vendeurUid]);
        produitIndex++;
      }
    }

    // ─── 6. COMMANDES + ARTICLES ────────────────────────────────────────────
    console.log('🛒 Création de 80 commandes...');
    for (let i = 1; i <= 80; i++) {
      const oid = `cmd_${String(i).padStart(5, '0')}`;
      const clientUid = clientUids[i % clientUids.length];
      const statut = statuts_commande[i % statuts_commande.length];
      const ville = villes[i % villes.length];
      const modePaiement = ['Orange Money', 'Espèces', 'Carte'][i % 3];

      const dateCommande = new Date();
      dateCommande.setDate(dateCommande.getDate() - Math.floor(Math.random() * 90));

      const nbArticles = Math.floor(Math.random() * 3) + 1;
      let montantTotal = 0;
      const articlesInserer = [];

      for (let j = 0; j < nbArticles; j++) {
        const produit = produitPids[(i * 3 + j) % produitPids.length];
        const quantite = Math.floor(Math.random() * 3) + 1;
        const sousTotal = produit.prix * quantite;
        montantTotal += sousTotal;
        articlesInserer.push({ ...produit, quantite, sous_total: sousTotal });
      }

      await client.query(`
        INSERT INTO commandes (oid, client_uid, montant_total, statut, adresse_ville, adresse_quartier, mode_paiement, date_commande)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (oid) DO NOTHING
      `, [oid, clientUid, montantTotal, statut, ville, 'Quartier Central', modePaiement, dateCommande]);

      for (const art of articlesInserer) {
        await client.query(`
          INSERT INTO commande_articles (commande_oid, pid, nom, categorie, prix_unit, quantite, sous_total)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [oid, art.pid, art.nom, art.categorie, art.prix, art.quantite, art.sous_total]);
      }
    }

    // ─── 7. AVIS ────────────────────────────────────────────────────────────
    console.log('⭐ Création des avis...');
    const commentaires = [
      'Excellent produit, je recommande !',
      'Bonne qualité, livraison rapide.',
      'Conforme à la description.',
      'Très satisfait de mon achat.',
      'Produit correct pour le prix.',
      'Je suis vraiment content, merci !',
    ];
    for (let i = 0; i < 40; i++) {
      const { pid } = produitPids[i % produitPids.length];
      const clientUid = clientUids[i % clientUids.length];
      const note = Math.floor(Math.random() * 2) + 4; // 4 ou 5
      await client.query(`
        INSERT INTO avis (pid, client_uid, note, commentaire)
        VALUES ($1, $2, $3, $4)
      `, [pid, clientUid, note, commentaires[i % commentaires.length]]);

      await client.query(`
        UPDATE produits SET
          note_moyenne = (SELECT AVG(note) FROM avis WHERE pid = $1),
          nombre_avis = (SELECT COUNT(*) FROM avis WHERE pid = $1)
        WHERE pid = $1
      `, [pid]);
    }

    await client.query('COMMIT');

    console.log('\n✅ Seeding terminé avec succès !');
    console.log(`   - 1 admin`);
    console.log(`   - ${nomsVendeurs.length} vendeurs`);
    console.log(`   - ${nomsClients.length} clients`);
    console.log(`   - ${produitIndex - 1} produits (10 par catégorie)`);
    console.log(`   - 80 commandes avec articles`);
    console.log(`   - 40 avis clients`);
    console.log('\n🔑 Mot de passe pour tous les comptes : password123');
    console.log('📧 Admin          : admin@conakrymarket.gn');
    console.log('📧 Vendeur test   : mamadou.traore@gmail.com');
    console.log('📧 Client test    : alpha.diaby@gmail.com\n');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Erreur lors du seeding :', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
