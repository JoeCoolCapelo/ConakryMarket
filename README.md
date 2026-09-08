# 🛍️ ConakryMarket

**ConakryMarket** est une plateforme e-commerce complète dédiée au marché guinéen (Conakry, Guinée). Elle permet aux vendeurs de publier leurs produits et aux clients d'acheter en ligne, avec un système d'abonnement pour les vendeurs et un panel d'administration complet.

---

## ✨ Fonctionnalités

### 👤 Clients
- Inscription / Connexion avec JWT
- Catalogue produits avec filtres (catégorie, ville, prix, note)
- Fiche produit détaillée avec images et avis
- Panier d'achat et passage de commande
- Historique et suivi des commandes
- Favoris
- Profil utilisateur avec photo

### 🏪 Vendeurs
- Tableau de bord avec statistiques (CA, commandes, produits)
- Gestion des produits (ajout, modification, suppression, images)
- Gestion des commandes reçues
- Système d'abonnement (actif / alerte / expiré / bloqué)
- Upload de preuve de paiement d'abonnement

### 🔧 Administration
- Dashboard admin avec KPIs globaux
- Gestion des utilisateurs (clients & vendeurs)
- Gestion des produits
- Gestion des commandes
- Gestion des abonnements vendeurs
- Authentification admin sécurisée

---

## 🗂️ Structure du projet

```
ConakryMarket/
├── conakrymarket-backend/       # API REST Node.js / Express
│   ├── src/
│   │   ├── config/              # Supabase, JWT, Cloudinary
│   │   ├── controllers/         # Logique métier
│   │   ├── middlewares/         # Auth JWT, abonnement, upload
│   │   ├── models/              # Modèles de données
│   │   ├── routes/              # Définition des routes API
│   │   ├── services/            # Agrégations & services
│   │   └── utils/               # Helpers, pagination, calculs
│   ├── scripts/
│   │   ├── supabase_schema.sql  # Schéma de la base de données
│   │   └── seed.js              # Script de données initiales
│   └── server.js                # Point d'entrée du serveur
│
└── conakrymarket-frontend/      # Application React / Vite
    └── src/
        ├── components/          # Composants réutilisables
        ├── pages/               # Pages (Catalogue, Profil, Admin…)
        ├── services/            # Appels API (axios)
        ├── store/               # Redux Toolkit (auth, panier, favoris)
        ├── hooks/               # Hooks personnalisés
        └── utils/               # Formatage prix, dates
```

---

## 🛠️ Stack technique

| Côté | Technologie |
|------|-------------|
| **Frontend** | React 18, Vite, Tailwind CSS, Redux Toolkit, Framer Motion |
| **Backend** | Node.js, Express.js |
| **Base de données** | Supabase (PostgreSQL) |
| **Authentification** | JWT (jsonwebtoken) + bcryptjs |
| **Stockage images** | Cloudinary |
| **Graphiques** | Chart.js + react-chartjs-2 |
| **Validation** | express-validator |
| **Tâches planifiées** | node-cron |

---

## 🚀 Installation et lancement

### Prérequis
- Node.js >= 18
- Un compte [Supabase](https://supabase.com)
- Un compte [Cloudinary](https://cloudinary.com)

### 1. Cloner le projet

```bash
git clone https://github.com/JoeCoolCapelo/ConakryMarket.git
cd ConakryMarket
```

### 2. Backend

```bash
cd conakrymarket-backend
npm install
```

Créer le fichier `.env` à partir de `.env.example` :

```env
# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=ta_anon_key
SUPABASE_SERVICE_ROLE_KEY=ta_service_role_key

# JWT
JWT_SECRET=ton_secret_jwt_super_securise

# Cloudinary
CLOUDINARY_CLOUD_NAME=ton_cloud_name
CLOUDINARY_API_KEY=ta_api_key
CLOUDINARY_API_SECRET=ton_api_secret

# Serveur
PORT=5000
```

Initialiser la base de données :
```bash
# Exécuter le schéma SQL dans Supabase (table Editor)
# Fichier : scripts/supabase_schema.sql

# (Optionnel) Insérer des données de test
npm run seed
```

Lancer le serveur :
```bash
npm run dev      # Développement (nodemon)
npm start        # Production
```

### 3. Frontend

```bash
cd conakrymarket-frontend
npm install
```

Créer le fichier `.env` :
```env
VITE_API_URL=http://localhost:5000/api
```

Lancer l'application :
```bash
npm run dev
```

L'application sera disponible sur **http://localhost:5173**

---

## 🗃️ Base de données

Le schéma SQL complet se trouve dans [`scripts/supabase_schema.sql`](./scripts/supabase_schema.sql).

### Tables principales

| Table | Description |
|-------|-------------|
| `clients` | Utilisateurs (clients, vendeurs, admin) |
| `produits` | Catalogue produits avec attributs par catégorie |
| `commandes` | Commandes clients |
| `avis` | Avis et notes sur les produits |
| `abonnements` | Abonnements vendeurs |

### Catégories de produits
- 📱 Électronique
- 👕 Vêtements
- 🥗 Alimentation
- 🌾 Équipement agricole

---

## 📡 API Routes

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/auth/register` | Inscription |
| `POST` | `/api/auth/login` | Connexion |
| `GET` | `/api/produits` | Liste des produits |
| `GET` | `/api/produits/:id` | Détail produit |
| `POST` | `/api/produits` | Créer un produit (vendeur) |
| `GET` | `/api/commandes` | Mes commandes |
| `POST` | `/api/commandes` | Passer une commande |
| `GET` | `/api/avis/:produitId` | Avis d'un produit |
| `POST` | `/api/avis` | Laisser un avis |
| `GET` | `/api/dashboard` | Stats vendeur |
| `GET` | `/api/admin/*` | Routes admin (protégées) |

---

## 🔒 Sécurité

- Mots de passe hashés avec **bcryptjs**
- Authentification par **JWT** (Bearer token)
- Middleware de vérification du **statut d'abonnement** pour les vendeurs
- Variables d'environnement pour toutes les clés sensibles
- Fichier `.env` exclu du dépôt Git

---

## 👨‍💻 Auteur

**Joseph Bangoura** — [@JoeCoolCapelo](https://github.com/JoeCoolCapelo)

---

## 📄 Licence

Ce projet est sous licence **MIT**.
