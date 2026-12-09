-- Plan 5 : espace admin plateforme. Aucun GRANT pour app_user sur les nouvelles colonnes (écrites par prismaAdmin).

-- Blocage motivé d'une boutique.
ALTER TABLE boutiques ADD COLUMN motif_blocage text, ADD COLUMN bloquee_le timestamptz;

-- Traitement des demandes d'abonnement : note de l'admin séparée de celle du commerçant, date de traitement.
ALTER TABLE abonnements ADD COLUMN note_admin text, ADD COLUMN traite_le timestamptz;
UPDATE abonnements SET traite_le = modifie_le WHERE statut <> 'en_attente';

-- RLS d'insertion plus stricte : le commerçant ne peut créer qu'une demande vierge en attente.
DROP POLICY tenant_isolation ON abonnements;
CREATE POLICY abonnements_lecture ON abonnements FOR SELECT TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
CREATE POLICY abonnements_insertion ON abonnements FOR INSERT TO app_user
  WITH CHECK (
    boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid
    AND statut = 'en_attente' AND valide_par IS NULL AND date_debut IS NULL AND date_fin IS NULL
    AND note_admin IS NULL AND traite_le IS NULL
  );
