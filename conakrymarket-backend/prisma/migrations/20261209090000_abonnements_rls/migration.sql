-- Plan 4 : abonnements côté commerçant, validation admin, coupure d'accès.

-- abonnements : RLS stricte. Le commerçant lit et crée ses demandes ; la validation/refus passe par prismaAdmin
-- (aucun UPDATE/DELETE pour app_user).
ALTER TABLE abonnements ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON abonnements TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT ON abonnements TO app_user;

-- Une seule demande en attente par boutique (409 DEMANDE_EN_ATTENTE côté API).
CREATE UNIQUE INDEX abonnements_une_demande_en_attente ON abonnements (boutique_id) WHERE statut = 'en_attente';

-- Instant de la dernière réactivation d'une boutique suspendue (délai de grâce de 72 h sur les commandes nouvelles).
-- Aucun GRANT pour app_user : seule l'admin/les tâches l'écrivent.
ALTER TABLE boutiques ADD COLUMN reactivee_le timestamptz;

-- Verrou de tâche planifiée à bail : une seule instance exécute la tâche à la fois.
-- Réservé à prismaAdmin (aucun droit pour app_user).
CREATE TABLE verrous_taches (
  nom text PRIMARY KEY,
  expire_le timestamptz NOT NULL
);
