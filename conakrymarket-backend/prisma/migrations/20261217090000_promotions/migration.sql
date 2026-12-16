-- Promotions : promos temporaires du vendeur (tables tenant) et promo admin sur les formules.

-- CreateEnum
CREATE TYPE "PorteePromotion" AS ENUM ('boutique', 'categorie', 'produits');

-- AlterTable
ALTER TABLE "formules" ADD COLUMN "promo_pourcentage" INTEGER,
ADD COLUMN "promo_libelle" TEXT,
ADD COLUMN "promo_debut" TIMESTAMPTZ(6),
ADD COLUMN "promo_fin" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "commandes" ADD COLUMN "promotion_titre" TEXT,
ADD COLUMN "promotion_pourcentage" INTEGER;

-- AlterTable
ALTER TABLE "commande_articles" ADD COLUMN "prix_normal" BIGINT;

-- CreateTable
CREATE TABLE "promotions" (
    "id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "pourcentage" INTEGER NOT NULL,
    "portee" "PorteePromotion" NOT NULL,
    "categorie_id" UUID,
    "debut" TIMESTAMPTZ(6) NOT NULL,
    "fin" TIMESTAMPTZ(6) NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifie_le" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_produits" (
    "promotion_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "boutique_id" UUID NOT NULL,

    CONSTRAINT "promotion_produits_pkey" PRIMARY KEY ("promotion_id","produit_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "promotions_boutique_id_id_key" ON "promotions"("boutique_id", "id");

-- CreateIndex
CREATE INDEX "promotions_boutique_id_debut_fin_idx" ON "promotions"("boutique_id", "debut", "fin");

-- CreateIndex
CREATE INDEX "promotion_produits_boutique_id_produit_id_idx" ON "promotion_produits"("boutique_id", "produit_id");

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_categorie_id_fkey" FOREIGN KEY ("categorie_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_produits" ADD CONSTRAINT "promotion_produits_boutique_id_fkey" FOREIGN KEY ("boutique_id") REFERENCES "boutiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_produits" ADD CONSTRAINT "promotion_produits_boutique_id_promotion_id_fkey" FOREIGN KEY ("boutique_id", "promotion_id") REFERENCES "promotions"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_produits" ADD CONSTRAINT "promotion_produits_boutique_id_produit_id_fkey" FOREIGN KEY ("boutique_id", "produit_id") REFERENCES "produits"("boutique_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contraintes métier
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_pourcentage_check" CHECK ("pourcentage" BETWEEN 5 AND 90);
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_periode_check" CHECK ("fin" > "debut");
ALTER TABLE "formules" ADD CONSTRAINT "formules_promo_pourcentage_check"
  CHECK ("promo_pourcentage" IS NULL OR "promo_pourcentage" BETWEEN 5 AND 90);

-- RLS : isolation par boutique (même politique que 20261207123059_rls)
ALTER TABLE promotions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON promotions TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON promotions TO app_user;

ALTER TABLE promotion_produits ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON promotion_produits TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON promotion_produits TO app_user;
