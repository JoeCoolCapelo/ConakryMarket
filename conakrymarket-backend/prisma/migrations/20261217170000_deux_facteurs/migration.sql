-- Double authentification (TOTP), obligatoire pour les admins.

-- AlterTable
ALTER TABLE "utilisateurs" ADD COLUMN "totp_secret" TEXT,
ADD COLUMN "totp_secret_attente" TEXT,
ADD COLUMN "totp_active_le" TIMESTAMPTZ(6),
ADD COLUMN "totp_dernier_pas" INTEGER,
ADD COLUMN "totp_echecs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "codes_secours" TEXT[] DEFAULT ARRAY[]::TEXT[];
