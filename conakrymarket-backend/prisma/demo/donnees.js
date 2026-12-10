// Données de démonstration (constantes pures, aucun accès à la base). Montants en GNF.
// Images : photos Unsplash déjà utilisées par l'ancien seed (legacy/scripts/seed.js).
const unsplash = (id) => `https://images.unsplash.com/${id}?w=800&q=80`;
// Bannières d'accueil (pleine largeur) : photos Unsplash en format large.
const banniere = (id) => `https://images.unsplash.com/${id}?w=1600&q=80&fit=crop`;

const IMAGES_MODE = [
  'photo-1521572163474-6864f9cf17ab', 'photo-1591047139829-d91aecb6caea',
  'photo-1618354691373-d851c5c3a990', 'photo-1550639525-c97d455acf70',
].map(unsplash);
// Ordre : l'image d'index i va au produit d'index i (Smartphone, Casque, Chargeur, Enceinte...) et à la catégorie d'ordre i.
const IMAGES_TECH = [
  'photo-1511707171634-5f897ff02aa9', 'photo-1498049794561-7780e7231661',
  'photo-1505740420928-5e560c06d30e', 'photo-1546868871-7041f2a55e12',
].map(unsplash);
const IMAGES_ALIMENTATION = [
  'photo-1542838132-92c53300491e', 'photo-1550989460-0adf9ea622e2',
  'photo-1608686207856-001b95cf60ca', 'photo-1588825838485-64537dc2eb70',
].map(unsplash);

const DOMAINE_EMAIL = 'demo.conakrymarket.test';

// categorie : index dans `categories`. Le produit d'index 5 est en rupture (stock 0) ; ceux d'index 0 et 1
// sont mis en avant ; celui d'index 2 a un prix barré. Les commandes ci-dessous ne commandent jamais l'index 5.
const MODE = {
  slug: 'mode-fanta',
  banniere: banniere('photo-1775135946288-ab8f63edff52'),
  nom: 'Mode Fanta',
  formule: 'Pro',
  couleur: '#D9480F',
  ville: 'Conakry',
  adresse: 'Marché de Madina, Conakry',
  description: 'Boubous, robes en wax et accessoires cousus à Conakry. Livraison dans toute la ville.',
  telephone: '+224621000001',
  whatsapp: '+224621000001',
  orange_money: '+224621000011',
  images: IMAGES_MODE,
  categories: ['Hommes', 'Femmes', 'Accessoires'],
  produits: [
    { nom: 'Boubou brodé homme', categorie: 0, prix: 350000, stock: 12, mis_en_avant: true, description: 'Boubou en bazin riche, broderie faite main.', caracteristiques: [{ nom: 'Matière', valeur: 'Bazin riche' }, { nom: 'Tailles', valeur: 'M à XXL' }] },
    { nom: 'Robe en wax', categorie: 1, prix: 180000, stock: 20, mis_en_avant: true, description: 'Robe longue en wax, coupe ajustée.', caracteristiques: [{ nom: 'Matière', valeur: 'Wax' }] },
    { nom: 'Chemise en lin', categorie: 0, prix: 120000, prix_barre: 160000, stock: 25, description: 'Chemise légère en lin, idéale pour la saison chaude.', caracteristiques: [{ nom: 'Matière', valeur: 'Lin' }] },
    { nom: 'Sac en cuir artisanal', categorie: 2, prix: 450000, stock: 8, description: 'Sac en cuir tanné, doublure en coton.', caracteristiques: [{ nom: 'Matière', valeur: 'Cuir' }] },
    { nom: 'Foulard en soie', categorie: 2, prix: 95000, stock: 30, description: 'Foulard imprimé, 90 x 90 cm.', caracteristiques: [] },
    { nom: 'Sandales tressées', categorie: 2, prix: 60000, stock: 0, description: 'Sandales en cuir tressé (réassort prévu).', caracteristiques: [] },
  ],
  clients: [
    { nom: 'Mariama Diallo', telephone: '+224622100001', ville: 'Conakry', quartier: 'Kaloum' },
    { nom: 'Ibrahima Barry', telephone: '+224622100002', ville: 'Conakry', quartier: 'Ratoma' },
    { nom: 'Aissatou Sow', telephone: '+224622100003', ville: 'Conakry', quartier: 'Matam' },
    { nom: 'Mamadou Camara', telephone: '+224622100004', ville: 'Conakry', quartier: 'Dixinn' },
  ],
};

const TECH = {
  slug: 'tech-kaloum',
  banniere: banniere('photo-1594434533760-02e0f3faaa68'),
  nom: 'Tech Kaloum',
  formule: 'Starter',
  couleur: '#1971C2',
  ville: 'Conakry',
  adresse: 'Avenue de la République, Kaloum',
  description: 'Smartphones, accessoires et petit électroménager, garantis et livrés à Conakry.',
  telephone: '+224621000002',
  whatsapp: '+224621000002',
  orange_money: '+224621000012',
  images: IMAGES_TECH,
  categories: ['Téléphones', 'Audio', 'Accessoires'],
  produits: [
    { nom: 'Smartphone Android 128 Go', categorie: 0, prix: 2200000, stock: 10, mis_en_avant: true, description: 'Écran 6,5 pouces, double SIM, garantie 12 mois.', caracteristiques: [{ nom: 'Mémoire', valeur: '128 Go' }, { nom: 'Garantie', valeur: '12 mois' }] },
    { nom: 'Casque Bluetooth', categorie: 1, prix: 350000, stock: 18, mis_en_avant: true, description: 'Casque sans fil, 20 heures d\'autonomie.', caracteristiques: [{ nom: 'Autonomie', valeur: '20 h' }] },
    { nom: 'Chargeur rapide 65 W', categorie: 2, prix: 150000, prix_barre: 200000, stock: 40, description: 'Chargeur USB-C compatible ordinateur et téléphone.', caracteristiques: [] },
    { nom: 'Enceinte portable', categorie: 1, prix: 480000, stock: 14, description: 'Enceinte étanche, son stéréo.', caracteristiques: [{ nom: 'Étanchéité', valeur: 'IPX7' }] },
    { nom: 'Batterie externe 20 000 mAh', categorie: 2, prix: 260000, stock: 22, description: 'Deux ports USB, charge rapide.', caracteristiques: [] },
    { nom: 'Montre connectée', categorie: 2, prix: 520000, stock: 0, description: 'Suivi d\'activité et notifications (en attente de réapprovisionnement).', caracteristiques: [] },
  ],
  clients: [
    { nom: 'Fodé Soumah', telephone: '+224623100001', ville: 'Conakry', quartier: 'Kipé' },
    { nom: 'Kadiatou Bah', telephone: '+224623100002', ville: 'Conakry', quartier: 'Lambanyi' },
    { nom: 'Sékou Keita', telephone: '+224623100003', ville: 'Coyah', quartier: 'Centre' },
    { nom: 'Fatoumata Condé', telephone: '+224623100004', ville: 'Conakry', quartier: 'Taouyah' },
  ],
};

const MARCHE = {
  slug: 'marche-madina',
  banniere: banniere('photo-1734255026082-82fdc81991f0'),
  nom: 'Marché Madina',
  formule: 'Starter',
  couleur: '#2F9E44',
  ville: 'Conakry',
  adresse: 'Grand marché de Madina, Conakry',
  description: 'Riz, huile, épices et produits frais du marché de Madina, livrés chez vous.',
  telephone: '+224621000003',
  whatsapp: '+224621000003',
  orange_money: '+224621000013',
  images: IMAGES_ALIMENTATION,
  categories: ['Céréales', 'Épicerie', 'Fruits et légumes'],
  produits: [
    { nom: 'Riz local 25 kg', categorie: 0, prix: 280000, stock: 40, mis_en_avant: true, description: 'Riz de Guinée Forestière, sac de 25 kg.', caracteristiques: [{ nom: 'Poids', valeur: '25 kg' }] },
    { nom: 'Huile de palme 5 L', categorie: 1, prix: 95000, stock: 35, mis_en_avant: true, description: 'Huile de palme rouge artisanale.', caracteristiques: [{ nom: 'Volume', valeur: '5 L' }] },
    { nom: 'Fonio précuit 1 kg', categorie: 0, prix: 40000, prix_barre: 55000, stock: 60, description: 'Fonio prêt en 5 minutes.', caracteristiques: [{ nom: 'Poids', valeur: '1 kg' }] },
    { nom: 'Piment moulu 500 g', categorie: 1, prix: 25000, stock: 50, description: 'Piment séché au soleil et moulu.', caracteristiques: [] },
    { nom: 'Mangues de Kindia (panier)', categorie: 2, prix: 70000, stock: 24, description: 'Panier d\'environ 5 kg de mangues mûres.', caracteristiques: [] },
    { nom: 'Ananas de Kindia', categorie: 2, prix: 30000, stock: 0, description: 'Ananas sucré (hors saison pour le moment).', caracteristiques: [] },
  ],
  clients: [
    { nom: 'Hawa Touré', telephone: '+224624100001', ville: 'Conakry', quartier: 'Hamdallaye' },
    { nom: 'Alpha Oumar Baldé', telephone: '+224624100002', ville: 'Conakry', quartier: 'Cosa' },
    { nom: 'Nene Sylla', telephone: '+224624100003', ville: 'Conakry', quartier: 'Bambeto' },
    { nom: 'Mohamed Lamine Traoré', telephone: '+224624100004', ville: 'Dubréka', quartier: 'Centre' },
  ],
};

// Six commandes par boutique, une par étape du cycle (2 livrées). `jours` : âge de la commande, en jours.
// `articles` : [index du produit, quantité]. Les délais (heures) entre étapes sont dans DELAIS_HEURES.
const COMMANDES = [
  { client: 0, mode_paiement: 'especes_livraison', statut: 'nouvelle', jours: 1, articles: [[0, 1]] },
  { client: 1, mode_paiement: 'orange_money', statut: 'confirmee', jours: 4, articles: [[1, 2], [3, 1]] },
  { client: 2, mode_paiement: 'orange_money', statut: 'payee', jours: 9, articles: [[2, 1]] },
  { client: 0, mode_paiement: 'especes_livraison', statut: 'livree', jours: 21, articles: [[0, 1], [4, 2]] },
  { client: 3, mode_paiement: 'orange_money', statut: 'livree', jours: 14, articles: [[1, 1], [3, 1]] },
  { client: 1, mode_paiement: 'orange_money', statut: 'annulee', jours: 27, articles: [[2, 2]] },
];

// Heures écoulées entre l'étape précédente et l'étape indiquée.
const DELAIS_HEURES = { confirmee: 3, payee: 20, livree: 48, annulee: 5 };

// Trois avis par boutique sur des articles de commandes livrées (index dans COMMANDES) ; un est masqué.
const AVIS = [
  { commande: 3, produit: 0, note: 5, commentaire: 'Très belle qualité, conforme aux photos. Livraison rapide.', masque: false },
  { commande: 3, produit: 4, note: 4, commentaire: 'Bon rapport qualité-prix.', masque: false },
  { commande: 4, produit: 3, note: 1, commentaire: 'Avis de test masqué par le marchand (propos hors sujet).', masque: true },
];

const BOUTIQUES = [MODE, TECH, MARCHE].map((b) => ({ ...b, commandes: COMMANDES, avis: AVIS }));

const ESSAI = {
  slug: 'essai-demo',
  nom: 'Essai Démo',
  ville: 'Conakry',
  description: 'Boutique en période d\'essai, sans produit : pour montrer le guide de démarrage.',
  telephone: '+224621000004',
  whatsapp: '+224621000004',
};

const JOURS_ABONNEMENT = 60;
const JOURS_ESSAI = 10;

module.exports = { BOUTIQUES, ESSAI, DOMAINE_EMAIL, DELAIS_HEURES, JOURS_ABONNEMENT, JOURS_ESSAI };
