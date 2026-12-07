-- Isolation des boutiques par Row-Level Security (spec §7.1).
-- Le rôle applicatif app_user (NOLOGIN, NOBYPASSRLS, non propriétaire des tables)
-- est activé par `SET LOCAL ROLE app_user` dans withBoutique ; la boutique courante
-- est lue dans `current_setting('app.boutique_id', true)`. Sans contexte : aucune ligne.
-- Le rôle propriétaire (prismaAdmin) n'est pas soumis à la RLS (pas de FORCE).

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
GRANT app_user TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO app_user;

-- ---------------------------------------------------------------------------
-- Tables tenant : RLS stricte
-- ---------------------------------------------------------------------------

-- moyens_paiement
ALTER TABLE moyens_paiement ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON moyens_paiement TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON moyens_paiement TO app_user;

-- categories
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON categories TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON categories TO app_user;

-- produits
ALTER TABLE produits ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON produits TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON produits TO app_user;

-- clients_boutique
ALTER TABLE clients_boutique ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON clients_boutique TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON clients_boutique TO app_user;

-- commandes
ALTER TABLE commandes ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON commandes TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON commandes TO app_user;

-- commande_articles
ALTER TABLE commande_articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON commande_articles TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON commande_articles TO app_user;

-- commande_historique
ALTER TABLE commande_historique ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON commande_historique TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON commande_historique TO app_user;

-- avis
ALTER TABLE avis ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON avis TO app_user
  USING (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (boutique_id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON avis TO app_user;

-- ---------------------------------------------------------------------------
-- boutiques : lecture et mise à jour de sa propre ligne uniquement
-- ---------------------------------------------------------------------------
ALTER TABLE boutiques ENABLE ROW LEVEL SECURITY;
CREATE POLICY boutique_self ON boutiques TO app_user
  USING (id = NULLIF(current_setting('app.boutique_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.boutique_id', true), '')::uuid);
GRANT SELECT, UPDATE ON boutiques TO app_user;

-- formules, reglages_plateforme : lecture seule
GRANT SELECT ON formules, reglages_plateforme TO app_user;

-- utilisateurs, abonnements, notifications : aucun droit pour app_user

-- ---------------------------------------------------------------------------
-- Contraintes métier
-- ---------------------------------------------------------------------------
ALTER TABLE produits ADD CONSTRAINT produits_stock_positif CHECK (stock >= 0);
ALTER TABLE avis ADD CONSTRAINT avis_note_1_5 CHECK (note BETWEEN 1 AND 5);

-- ---------------------------------------------------------------------------
-- Supabase : fermer l'API REST automatique (PostgREST) — spec §7.10
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
  END IF;
END $$;
