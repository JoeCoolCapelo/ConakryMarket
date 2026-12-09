-- Plan 6 : file d'attente des notifications email (outbox) et invalidation des sessions.
-- app_user n'a que INSERT sur notifications (ni SELECT, ni UPDATE, ni DELETE) : le worker passe par prismaAdmin.

-- Destinataire : exactement une des trois formes (email, utilisateur, rôle admin).
ALTER TABLE notifications RENAME COLUMN destinataire TO destinataire_email;
ALTER TABLE notifications ALTER COLUMN destinataire_email DROP NOT NULL;

ALTER TABLE notifications
  ADD COLUMN destinataire_utilisateur_id uuid,
  ADD COLUMN destinataire_role text,
  ADD COLUMN cle_unicite text,
  ADD COLUMN contenu_html text NOT NULL DEFAULT '',
  ADD COLUMN sensible boolean NOT NULL DEFAULT false,
  ADD COLUMN prochain_essai_le timestamptz(6) NOT NULL DEFAULT now(),
  ADD COLUMN verrouille_jusqu_a timestamptz(6),
  ADD COLUMN envoye_le timestamptz(6);

ALTER TABLE notifications
  ADD CONSTRAINT notifications_destinataire_utilisateur_id_fkey
    FOREIGN KEY (destinataire_utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT notifications_destinataire_unique_chk
    CHECK (num_nonnulls(destinataire_email, destinataire_utilisateur_id, destinataire_role) = 1),
  ADD CONSTRAINT notifications_destinataire_role_chk
    CHECK (destinataire_role IS NULL OR destinataire_role = 'admin');

-- Idempotence : un second enfilement de la même clé ne fait rien.
CREATE UNIQUE INDEX "notifications_cle_unicite_key" ON notifications(cle_unicite);

-- Le worker réserve les lignes par (statut, prochain_essai_le).
DROP INDEX "notifications_statut_idx";
CREATE INDEX "notifications_statut_prochain_essai_le_idx" ON notifications(statut, prochain_essai_le);

GRANT INSERT ON notifications TO app_user;

-- Les jetons émis avant ce instant sont refusés par protect.
ALTER TABLE utilisateurs ADD COLUMN mot_de_passe_modifie_le timestamptz(6);
