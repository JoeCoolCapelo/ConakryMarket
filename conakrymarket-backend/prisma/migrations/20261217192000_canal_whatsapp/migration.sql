-- Canal d'envoi des notifications : email (défaut) ou whatsapp (alertes de sécurité de l'admin).

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN "canal" TEXT NOT NULL DEFAULT 'email';
