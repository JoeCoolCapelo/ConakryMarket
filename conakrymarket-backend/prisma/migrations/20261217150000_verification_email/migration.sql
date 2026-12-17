-- Vérification de l'adresse email du vendeur : tant qu'elle n'est pas confirmée, sa boutique reste cachée.

-- AlterTable
ALTER TABLE "utilisateurs" ADD COLUMN "email_verifie_le" TIMESTAMPTZ(6),
ADD COLUMN "verif_email_hash" TEXT,
ADD COLUMN "verif_email_expire" TIMESTAMPTZ(6);

-- Les comptes existants (vendeurs, démos, admin) sont considérés comme confirmés : personne n'est bloqué.
UPDATE "utilisateurs" SET "email_verifie_le" = "cree_le";
