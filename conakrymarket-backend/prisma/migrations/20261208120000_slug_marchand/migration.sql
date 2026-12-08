-- Le marchand change lui-même le slug de sa boutique (plan 3) : unicité garantie par l'index unique,
-- validation (format, mots réservés) côté application. Les autres colonnes de plateforme restent exclues.
GRANT UPDATE (slug) ON boutiques TO app_user;
