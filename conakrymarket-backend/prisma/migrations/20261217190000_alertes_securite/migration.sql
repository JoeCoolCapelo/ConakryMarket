-- Journal des connexions ratées, pour les alertes de sécurité.

-- CreateTable
CREATE TABLE "echecs_connexion" (
    "id" UUID NOT NULL,
    "utilisateur_id" UUID,
    "type" TEXT NOT NULL,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "echecs_connexion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "echecs_connexion_cree_le_idx" ON "echecs_connexion"("cree_le");

-- CreateIndex
CREATE INDEX "echecs_connexion_utilisateur_id_cree_le_idx" ON "echecs_connexion"("utilisateur_id", "cree_le");

-- AddForeignKey
ALTER TABLE "echecs_connexion" ADD CONSTRAINT "echecs_connexion_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateurs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
