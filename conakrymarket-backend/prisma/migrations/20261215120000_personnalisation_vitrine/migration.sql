-- Personnalisation de la vitrine par le marchand : réseaux sociaux, texte et photos de l'accueil, infos pratiques.
CREATE TYPE "CadrageAccueil" AS ENUM ('haut', 'centre', 'bas');
CREATE TYPE "AssombrissementAccueil" AS ENUM ('leger', 'moyen', 'fort');

ALTER TABLE "boutiques"
  ADD COLUMN "email_contact" TEXT,
  ADD COLUMN "facebook_url" TEXT,
  ADD COLUMN "instagram_url" TEXT,
  ADD COLUMN "tiktok_url" TEXT,
  ADD COLUMN "titre_accueil" TEXT,
  ADD COLUMN "sous_titre_accueil" TEXT,
  ADD COLUMN "texte_bouton_accueil" TEXT,
  ADD COLUMN "photos_accueil" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "cadrage_accueil" "CadrageAccueil" NOT NULL DEFAULT 'centre',
  ADD COLUMN "assombrissement_accueil" "AssombrissementAccueil" NOT NULL DEFAULT 'moyen',
  ADD COLUMN "horaires" TEXT,
  ADD COLUMN "infos_livraison" TEXT;

-- La bannière existante devient la première photo de l'accueil.
UPDATE "boutiques" SET "photos_accueil" = ARRAY["banniere_url"] WHERE "banniere_url" IS NOT NULL;

-- Le marchand modifie ces colonnes sur sa propre ligne (RLS boutique_self), comme les autres réglages.
GRANT UPDATE (email_contact, facebook_url, instagram_url, tiktok_url, titre_accueil, sous_titre_accueil,
              texte_bouton_accueil, photos_accueil, cadrage_accueil, assombrissement_accueil, horaires,
              infos_livraison) ON boutiques TO app_user;
