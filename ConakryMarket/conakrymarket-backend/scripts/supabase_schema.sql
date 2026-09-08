-- clients
CREATE TABLE clients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  uid TEXT UNIQUE NOT NULL,
  nom TEXT NOT NULL,
  telephone TEXT,
  email TEXT UNIQUE NOT NULL,
  mot_de_passe TEXT NOT NULL,
  ville TEXT,
  age INTEGER,
  photo_profil TEXT,
  role TEXT CHECK (role IN ('client','vendeur','admin')) DEFAULT 'client',
  date_inscription TIMESTAMPTZ DEFAULT NOW(),
  nb_commandes_total INTEGER DEFAULT 0,
  ca_total NUMERIC DEFAULT 0,
  statut_abonnement TEXT CHECK (statut_abonnement IN ('actif','alerte','expiré','bloqué','aucun')) DEFAULT 'aucun',
  date_fin_abonnement TIMESTAMPTZ,
  compte_bloque BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- produits
CREATE TABLE produits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  pid TEXT UNIQUE NOT NULL,
  nom TEXT NOT NULL,
  vendeur_uid TEXT NOT NULL,
  categorie TEXT CHECK (categorie IN ('Électronique','Vêtements','Alimentation','Équipement agricole')) NOT NULL,
  prix NUMERIC NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  ville_vendeur TEXT,
  images TEXT[] DEFAULT '{}',
  description TEXT,
  note_moyenne NUMERIC DEFAULT 0,
  nombre_avis INTEGER DEFAULT 0,
  marque TEXT, modele TEXT, processeur TEXT,
  ram_go INTEGER, stockage_go INTEGER,
  taille TEXT[], couleurs TEXT[],
  matiere TEXT, poids_kg NUMERIC, unite TEXT,
  peremption TIMESTAMPTZ, puissance_w INTEGER, garantie_mois INTEGER,
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- commandes
CREATE TABLE commandes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  oid TEXT UNIQUE NOT NULL,
  client_uid TEXT NOT NULL,
  date_commande TIMESTAMPTZ DEFAULT NOW(),
  statut TEXT CHECK (statut IN ('en_attente','livré','annulé')) DEFAULT 'en_attente',
  montant_total NUMERIC NOT NULL,
  mode_paiement TEXT CHECK (mode_paiement IN ('Orange Money','Espèces','Carte')),
  adresse_ville TEXT,
  adresse_quartier TEXT,
  adresse_details TEXT,
  date_livraison TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- commande_articles (remplace le tableau embarqué MongoDB)
CREATE TABLE commande_articles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  commande_oid TEXT NOT NULL REFERENCES commandes(oid) ON DELETE CASCADE,
  pid TEXT,
  nom TEXT,
  categorie TEXT,
  quantite INTEGER,
  prix_unit NUMERIC,
  sous_total NUMERIC
);

-- avis
CREATE TABLE avis (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  pid TEXT NOT NULL,
  client_uid TEXT NOT NULL,
  note INTEGER CHECK (note BETWEEN 1 AND 5) NOT NULL,
  commentaire TEXT,
  date_avis TIMESTAMPTZ DEFAULT NOW(),
  utile INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- abonnements
CREATE TABLE abonnements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  vendeur_uid TEXT NOT NULL,
  type TEXT CHECK (type IN ('mensuel','annuel')) NOT NULL,
  montant NUMERIC NOT NULL,
  statut TEXT CHECK (statut IN ('en_attente','actif','alerte','expiré','bloqué','refusé')) DEFAULT 'en_attente',
  mode_paiement TEXT,
  code_marchand TEXT,
  numero_paiement TEXT,
  preuve_paiement TEXT,
  date_debut TIMESTAMPTZ,
  date_fin TIMESTAMPTZ,
  date_paiement TIMESTAMPTZ DEFAULT NOW(),
  enregistre_par TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
