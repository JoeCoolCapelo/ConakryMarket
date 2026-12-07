-- CreateEnum
CREATE TYPE "Role" AS ENUM ('marchand', 'admin');

-- CreateEnum
CREATE TYPE "StatutBoutique" AS ENUM ('essai', 'active', 'alerte', 'suspendue');

-- CreateEnum
CREATE TYPE "TypePaiement" AS ENUM ('especes_livraison', 'orange_money', 'mtn_momo');

-- CreateEnum
CREATE TYPE "DureeAbonnement" AS ENUM ('mensuel', 'annuel');

-- CreateEnum
CREATE TYPE "StatutAbonnement" AS ENUM ('en_attente', 'valide', 'refuse');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('nouvelle', 'confirmee', 'payee', 'livree', 'annulee');

-- CreateEnum
CREATE TYPE "StatutNotification" AS ENUM ('en_attente', 'envoye', 'echec');

-- CreateTable
CREATE TABLE "utilisateurs" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "mot_de_passe_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'marchand',
    "photo_url" TEXT,
    "reset_token_hash" TEXT,
    "reset_token_expire" TIMESTAMPTZ(6),
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formules" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "prix_mensuel" BIGINT NOT NULL,
    "prix_annuel" BIGINT NOT NULL,
    "max_produits" INTEGER,
    "retirer_mention" BOOLEAN NOT NULL DEFAULT false,
    "domaine_perso" BOOLEAN NOT NULL DEFAULT false,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "formules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reglages_plateforme" (
    "cle" TEXT NOT NULL,
    "valeur" JSONB NOT NULL,

    CONSTRAINT "reglages_plateforme_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "statut" "StatutNotification" NOT NULL DEFAULT 'en_attente',
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boutiques" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "proprietaire_id" UUID NOT NULL,
    "logo_url" TEXT,
    "banniere_url" TEXT,
    "couleur_principale" TEXT NOT NULL DEFAULT '#F97316',
    "description" TEXT,
    "telephone" TEXT,
    "whatsapp" TEXT,
    "adresse" TEXT,
    "ville" TEXT,
    "statut" "StatutBoutique" NOT NULL DEFAULT 'essai',
    "bloquee_par_admin" BOOLEAN NOT NULL DEFAULT false,
    "formule_id" UUID,
    "date_fin_essai" TIMESTAMPTZ(6),
    "date_fin_abonnement" TIMESTAMPTZ(6),
    "prochain_numero_commande" INTEGER NOT NULL DEFAULT 1,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "boutiques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abonnements" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "formule_id" UUID NOT NULL,
    "duree" "DureeAbonnement" NOT NULL,
    "montant" BIGINT NOT NULL,
    "statut" "StatutAbonnement" NOT NULL DEFAULT 'en_attente',
    "mode_paiement" TEXT NOT NULL,
    "reference" TEXT,
    "date_debut" TIMESTAMPTZ(6),
    "date_fin" TIMESTAMPTZ(6),
    "valide_par" UUID,
    "note" TEXT,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "abonnements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moyens_paiement" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "type" "TypePaiement" NOT NULL,
    "numero" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "moyens_paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "image_url" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produits" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "categorie_id" UUID,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "prix" BIGINT NOT NULL,
    "prix_barre" BIGINT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "images" TEXT[],
    "description" TEXT,
    "caracteristiques" JSONB NOT NULL DEFAULT '[]',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "mis_en_avant" BOOLEAN NOT NULL DEFAULT false,
    "note_moyenne" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "produits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients_boutique" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "email" TEXT,
    "adresse" TEXT,
    "nb_commandes" INTEGER NOT NULL DEFAULT 0,
    "total_achats" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "clients_boutique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commandes" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "jeton_suivi" TEXT NOT NULL,
    "client_id" UUID,
    "client_nom" TEXT NOT NULL,
    "client_telephone" TEXT NOT NULL,
    "client_email" TEXT,
    "client_ville" TEXT,
    "client_quartier" TEXT,
    "client_details" TEXT,
    "montant_total" BIGINT NOT NULL,
    "mode_paiement" "TypePaiement" NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'nouvelle',
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "commandes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commande_articles" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "produit_id" UUID,
    "nom" TEXT NOT NULL,
    "prix_unitaire" BIGINT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "sous_total" BIGINT NOT NULL,

    CONSTRAINT "commande_articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commande_historique" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "statut" "StatutCommande" NOT NULL,
    "date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "par" TEXT NOT NULL,

    CONSTRAINT "commande_historique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avis" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "commande_id" UUID NOT NULL,
    "nom_client" TEXT NOT NULL,
    "note" INTEGER NOT NULL,
    "commentaire" TEXT,
    "masque" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "avis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_email_key" ON "utilisateurs"("email");

-- CreateIndex
CREATE UNIQUE INDEX "formules_nom_key" ON "formules"("nom");

-- CreateIndex
CREATE INDEX "notifications_statut_idx" ON "notifications"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "boutiques_slug_key" ON "boutiques"("slug");

-- CreateIndex
CREATE INDEX "boutiques_proprietaire_id_idx" ON "boutiques"("proprietaire_id");

-- CreateIndex
CREATE INDEX "abonnements_boutique_id_statut_idx" ON "abonnements"("boutique_id", "statut");

-- CreateIndex
CREATE INDEX "abonnements_statut_idx" ON "abonnements"("statut");

-- CreateIndex
CREATE INDEX "moyens_paiement_boutique_id_idx" ON "moyens_paiement"("boutique_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_boutique_id_slug_key" ON "categories"("boutique_id", "slug");

-- CreateIndex
CREATE INDEX "produits_boutique_id_categorie_id_idx" ON "produits"("boutique_id", "categorie_id");

-- CreateIndex
CREATE INDEX "produits_boutique_id_actif_idx" ON "produits"("boutique_id", "actif");

-- CreateIndex
CREATE UNIQUE INDEX "produits_boutique_id_slug_key" ON "produits"("boutique_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "clients_boutique_boutique_id_telephone_key" ON "clients_boutique"("boutique_id", "telephone");

-- CreateIndex
CREATE UNIQUE INDEX "commandes_jeton_suivi_key" ON "commandes"("jeton_suivi");

-- CreateIndex
CREATE INDEX "commandes_boutique_id_statut_idx" ON "commandes"("boutique_id", "statut");

-- CreateIndex
CREATE INDEX "commandes_boutique_id_client_id_idx" ON "commandes"("boutique_id", "client_id");

-- CreateIndex
CREATE INDEX "commandes_boutique_id_cree_le_idx" ON "commandes"("boutique_id", "cree_le");

-- CreateIndex
CREATE UNIQUE INDEX "commandes_boutique_id_numero_key" ON "commandes"("boutique_id", "numero");

-- CreateIndex
CREATE INDEX "commande_articles_boutique_id_commande_id_idx" ON "commande_articles"("boutique_id", "commande_id");

-- CreateIndex
CREATE INDEX "commande_articles_boutique_id_produit_id_idx" ON "commande_articles"("boutique_id", "produit_id");

-- CreateIndex
CREATE INDEX "commande_historique_boutique_id_commande_id_idx" ON "commande_historique"("boutique_id", "commande_id");

-- CreateIndex
CREATE INDEX "avis_boutique_id_produit_id_idx" ON "avis"("boutique_id", "produit_id");

-- CreateIndex
CREATE UNIQUE INDEX "avis_commande_id_produit_id_key" ON "avis"("commande_id", "produit_id");

-- AddForeignKey
ALTER TABLE "boutiques" ADD CONSTRAINT "boutiques_proprietaire_id_fkey" FOREIGN KEY ("proprietaire_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boutiques" ADD CONSTRAINT "boutiques_formule_id_fkey" FOREIGN KEY ("formule_id") REFERENCES "formules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_formule_id_fkey" FOREIGN KEY ("formule_id") REFERENCES "formules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_valide_par_fkey" FOREIGN KEY ("valide_par") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moyens_paiement" ADD CONSTRAINT "moyens_paiement_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_categorie_id_fkey" FOREIGN KEY ("categorie_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients_boutique" ADD CONSTRAINT "clients_boutique_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients_boutique"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_articles" ADD CONSTRAINT "commande_articles_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_articles" ADD CONSTRAINT "commande_articles_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_articles" ADD CONSTRAINT "commande_articles_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_historique" ADD CONSTRAINT "commande_historique_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_historique" ADD CONSTRAINT "commande_historique_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_produit_id_fkey" FOREIGN KEY ("produit_id") REFERENCES "produits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
