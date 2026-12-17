-- Appareils déjà vus par compte (empreintes sha256), pour l alerte « nouvel appareil ».

-- AlterTable
ALTER TABLE "utilisateurs" ADD COLUMN "appareils_connus" TEXT[] DEFAULT ARRAY[]::TEXT[];
