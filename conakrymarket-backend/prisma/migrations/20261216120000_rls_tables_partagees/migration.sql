-- Supabase active la RLS sur les tables du schéma public. Sans politique, app_user ne pouvait plus
-- enfiler de notification (INSERT refusé : toute commande échouait) ni lire les formules et réglages
-- (lecture vide). On active la RLS partout (même comportement en local qu'en production) et on donne à
-- app_user exactement les droits déjà accordés par GRANT. Le propriétaire (prismaAdmin, worker) n'est pas concerné.

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notifications_insertion_app ON notifications;
CREATE POLICY notifications_insertion_app ON notifications FOR INSERT TO app_user WITH CHECK (true);

ALTER TABLE formules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS formules_lecture_app ON formules;
CREATE POLICY formules_lecture_app ON formules FOR SELECT TO app_user USING (true);

ALTER TABLE reglages_plateforme ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS reglages_plateforme_lecture_app ON reglages_plateforme;
CREATE POLICY reglages_plateforme_lecture_app ON reglages_plateforme FOR SELECT TO app_user USING (true);
