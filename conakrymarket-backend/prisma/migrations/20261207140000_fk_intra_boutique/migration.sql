-- FK composites (boutique_id, x_id) : une ligne ne peut référencer qu'un parent de SA boutique.
-- (Les vérifications de FK contournent la RLS ; sans cela une boutique pourrait viser les lignes d'une autre.)

-- DropForeignKey
ALTER TABLE "avis" DROP CONSTRAINT "avis_commande_id_fkey";

-- DropForeignKey
ALTER TABLE "avis" DROP CONSTRAINT "avis_produit_id_fkey";

-- DropForeignKey
ALTER TABLE "commande_articles" DROP CONSTRAINT "commande_articles_commande_id_fkey";

-- DropForeignKey
ALTER TABLE "commande_articles" DROP CONSTRAINT "commande_articles_produit_id_fkey";

-- DropForeignKey
ALTER TABLE "commande_historique" DROP CONSTRAINT "commande_historique_commande_id_fkey";

-- DropForeignKey
ALTER TABLE "commandes" DROP CONSTRAINT "commandes_client_id_fkey";

-- DropForeignKey
ALTER TABLE "produits" DROP CONSTRAINT "produits_categorie_id_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "categories_boutique_id_id_key" ON "categories"("boutique_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_boutique_boutique_id_id_key" ON "clients_boutique"("boutique_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "commandes_boutique_id_id_key" ON "commandes"("boutique_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "produits_boutique_id_id_key" ON "produits"("boutique_id", "id");

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_boutique_id_categorie_id_fkey" FOREIGN KEY ("boutique_id", "categorie_id") REFERENCES "categories"("boutique_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_boutique_id_client_id_fkey" FOREIGN KEY ("boutique_id", "client_id") REFERENCES "clients_boutique"("boutique_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_articles" ADD CONSTRAINT "commande_articles_boutique_id_commande_id_fkey" FOREIGN KEY ("boutique_id", "commande_id") REFERENCES "commandes"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_articles" ADD CONSTRAINT "commande_articles_boutique_id_produit_id_fkey" FOREIGN KEY ("boutique_id", "produit_id") REFERENCES "produits"("boutique_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commande_historique" ADD CONSTRAINT "commande_historique_boutique_id_commande_id_fkey" FOREIGN KEY ("boutique_id", "commande_id") REFERENCES "commandes"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_boutique_id_produit_id_fkey" FOREIGN KEY ("boutique_id", "produit_id") REFERENCES "produits"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_boutique_id_commande_id_fkey" FOREIGN KEY ("boutique_id", "commande_id") REFERENCES "commandes"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;


-- boutiques : app_user ne met à jour que les colonnes de réglages marchand (+ compteur de commandes).
-- Exclues : id, proprietaire_id, slug, statut, bloquee_par_admin, formule_id,
--           date_fin_essai, date_fin_abonnement, cree_le (gérées par la plateforme via prismaAdmin).
REVOKE UPDATE ON boutiques FROM app_user;
GRANT UPDATE (nom, logo_url, banniere_url, couleur_principale, description, telephone, whatsapp,
              adresse, ville, prochain_numero_commande, modifie_le) ON boutiques TO app_user;
