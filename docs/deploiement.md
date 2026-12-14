# Déployer ConakryMarket (Supabase + Render)

Un seul service Render sert l'API et le frontend construit (`conakrymarket-frontend/dist`). La base PostgreSQL est hébergée par Supabase.

Variables d'environnement : voir `conakrymarket-backend/.env.example` (la plupart y sont décrites ; la configuration lue par le serveur est dans `src/core/config.js`).

## 1. Supabase

1. Créer un projet dans une région **Europe (Francfort)**, comme Render.
2. Bouton **Connect** (en haut du tableau de bord), onglet *Connection string*, type *URI*. Relever :
   - **`DATABASE_URL`** : **Transaction pooler** (port 6543), en ajoutant `?pgbouncer=true&connection_limit=5` à la fin.
     Exemple : `postgresql://postgres.<ref>:<mot-de-passe>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5`
   - **`DIRECT_URL`** : **Session pooler** (port 5432), utilisé par `prisma migrate deploy`.
     Exemple : `postgresql://postgres.<ref>:<mot-de-passe>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`
     Ne pas prendre la *Direct connection* (`db.<ref>.supabase.co`) : elle n'est joignable qu'en IPv6, que Render ne gère pas.
   - Remplacer `[YOUR-PASSWORD]` par le mot de passe de la base (*Project Settings > Database > Reset database password* si vous l'avez perdu).
     S'il contient des caractères spéciaux (`@ : / ? # % &`), les encoder (`@` → `%40`, `#` → `%23`…) ou choisir un mot de passe sans ces caractères.
3. La migration RLS (`rls`) retire tous les droits aux rôles `anon` et `authenticated` : l'API Supabase directe ne peut donc rien lire. Après le premier déploiement, vérifier dans le *SQL Editor* :
   ```sql
   SELECT grantee, table_name, privilege_type
   FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated');
   ```
   Le résultat doit être **vide**.
4. Si la base contient déjà des formules (base existante), lancer avant la migration `formules_nom_unique` :
   ```bash
   cd conakrymarket-backend
   node scripts/verifierFormules.js   # code 1 s'il existe des noms de formule en double
   ```
   (avec `DATABASE_URL` pointant vers cette base). Corriger les doublons avant de déployer.

**Offre gratuite Supabase :** le projet est **mis en pause après une semaine d'inactivité**. L'application devient alors injoignable jusqu'à ce que vous le relanciez depuis le tableau de bord Supabase. Pour une vraie mise en ligne, prévoir une offre payante.

## 2. Render

1. Dans Render : *New > Blueprint*, choisir le dépôt et la branche. Render lit `render.yaml` à la racine et crée le service `conakrymarket` (région Francfort).
2. Saisir les variables marquées `sync: false` :

   | Variable | Valeur |
   | --- | --- |
   | `DATABASE_URL` | pooler Supabase (étape 1) |
   | `DIRECT_URL` | connexion directe Supabase (étape 1) |
   | `FRONTEND_URL` | URL publique du service, sans `/` final (ex. `https://conakrymarket.onrender.com`) |
   | `CORS_ORIGINS` | la même URL (le frontend est servi par le même service) |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | voir étape 5 |
   | `BREVO_API_KEY`, `BREVO_EXPEDITEUR_EMAIL` | voir étape 4 |

   `JWT_SECRET` est généré par Render (32 caractères au moins sont exigés). `NODE_ENV=production`, `NODE_VERSION=20`, `BREVO_EXPEDITEUR_NOM` et `TACHES_ACTIVES=true` sont déjà dans le blueprint.
   Si l'URL du service n'est connue qu'après la création, déployer une première fois puis renseigner `FRONTEND_URL` et `CORS_ORIGINS` et redéployer : sans `FRONTEND_URL`, le serveur refuse de démarrer en production.
3. **Plan payant conseillé.** Sur l'offre gratuite, l'instance **s'endort après environ 15 minutes sans trafic** : les tâches planifiées (envoi des emails, expiration des commandes, statuts) sont alors **suspendues** jusqu'à la requête suivante, et le premier chargement est lent.
4. **Offre gratuite : migrations.** `preDeployCommand` n'existe que sur les offres payantes. Sur l'offre gratuite, passer `plan: starter` à `plan: free`, supprimer la ligne `preDeployCommand` de `render.yaml` et terminer le `buildCommand` par `&& npx prisma migrate deploy` (le build dispose alors de `DIRECT_URL`) :
   ```yaml
   buildCommand: cd conakrymarket-frontend && npm ci --include=dev && npm run build && cd ../conakrymarket-backend && npm ci --include=dev && npx prisma generate && npx prisma migrate deploy
   ```
5. Contrôle de santé : `/api/health`.
6. `--include=dev` dans les commandes de build est indispensable : `NODE_ENV=production` fait sinon ignorer les dépendances de développement (vite, tailwindcss, CLI `prisma`) nécessaires à la construction. `npx prisma migrate deploy` utilise alors la version de Prisma épinglée du backend, installée par le build.

Pour contrôler la configuration depuis le shell Render (n'affiche aucune valeur, seulement présent/absent ; code 1 si la configuration est invalide) :
```bash
cd conakrymarket-backend && node scripts/verifierConfig.js
```

## 3. Premier déploiement

Les migrations s'exécutent avant la mise en service (`preDeployCommand`, ou fin du build sur l'offre gratuite). Une fois le service démarré, sur une **offre payante**, ouvrir le **Shell** Render :

```bash
cd conakrymarket-backend
# 1. Formules et réglages par défaut (idempotent)
npm run db:seed
# 2. Compte administrateur (le mot de passe n'est jamais passé en argument)
ADMIN_PASSWORD='<mot-de-passe-8-caracteres-min>' node scripts/createAdmin.js --email admin@exemple.com --nom "Admin"
```

En option, les boutiques de démonstration (refusées en production sans `SEED_DEMO=true`) :
```bash
SEED_DEMO=true DEMO_PASSWORD='<mot-de-passe-commun-des-marchands-de-demo>' npm run db:seed
```
**Offre gratuite : pas de Shell Render.** Lancer les mêmes commandes depuis votre machine, dans `conakrymarket-backend` (après `npm ci`), **sans lire votre `.env` local** : Prisma et `dotenv` le chargent automatiquement et complètent toute variable absente. Il contient le plus souvent `NODE_ENV=development`, un `ADMIN_PASSWORD` et un `DEMO_PASSWORD` de développement : sans précaution, la démo et un compte administrateur de test seraient créés sur la base de production. Utiliser donc **un clone neuf** du dépôt, ou déplacer provisoirement `conakrymarket-backend/.env` hors du dossier (et le remettre ensuite). Définir ensuite, dans la session du terminal uniquement, toutes les variables nécessaires (bash). Ne jamais écrire un mot de passe dans la commande (il resterait dans l'historique du shell) ni dans un fichier versionné.
```bash
cd conakrymarket-backend
export NODE_ENV=production                      # toute la session suit les règles de production
export JWT_SECRET="$(openssl rand -hex 32)"     # sert seulement à charger la configuration (32 caractères au moins)
export FRONTEND_URL='https://<service>.onrender.com'
export DATABASE_URL='<url-session-pooler-supabase>' DIRECT_URL='<url-session-pooler-supabase>'   # Session pooler, port 5432
npm run db:seed                                 # formules et réglages (aucune démo : NODE_ENV=production)
read -rs ADMIN_PASSWORD && export ADMIN_PASSWORD   # saisie masquée, 8 caractères au moins
node scripts/createAdmin.js --email admin@exemple.com --nom "Admin"
# Option : boutiques de démonstration
read -rs DEMO_PASSWORD && export DEMO_PASSWORD
SEED_DEMO=true npm run db:seed
unset NODE_ENV JWT_SECRET FRONTEND_URL DATABASE_URL DIRECT_URL ADMIN_PASSWORD DEMO_PASSWORD
```
Les comptes de démonstration se terminent par `@demo.conakrymarket.test`. Ne pas créer la démo sur une base contenant de vraies données sans l'avoir décidé. Si la création de la démo échoue en cours de route (réseau), la boutique partielle est supprimée : relancer simplement la même commande.

**Vieillissement de la démo.** Les boutiques de démonstration suivent les règles normales : l'essai de `essai-demo` expire, les boutiques actives sont suspendues environ 60 jours après la création (fin d'abonnement), et la commande « nouvelle » est annulée automatiquement au bout de quelques jours. Aucun email n'est envoyé aux adresses `@demo.conakrymarket.test` (ignorées par l'envoi). Pour rafraîchir la démo : supprimer les boutiques de démonstration (l'administration n'offre pas de suppression ; dans l'éditeur SQL de Supabase : `DELETE FROM boutiques WHERE slug IN ('mode-fanta', …)` avec les slugs de `conakrymarket-backend/prisma/demo/donnees.js` ; les produits, commandes et avis sont supprimés en cascade), puis relancer le seed avec `SEED_DEMO=true` comme ci-dessus. Le réglage `boutiques_vitrines` de la page d'accueil, déjà rempli, n'est pas modifié : le vider (ou y mettre les nouveaux identifiants) depuis l'administration.

## 4. Brevo (emails)

Sans `BREVO_API_KEY`, les emails sont seulement écrits dans les journaux.

1. Créer un compte Brevo et ajouter votre **domaine expéditeur** (*Senders, domains & dedicated IPs*).
2. Ajouter chez votre registraire DNS les enregistrements demandés par Brevo : **SPF** et **DKIM** (et DMARC conseillé), puis les faire valider.
3. Vérifier l'**adresse expéditrice** (`BREVO_EXPEDITEUR_EMAIL`, obligatoire dès que la clé est définie).
4. Créer une **clé API** (*SMTP & API > API Keys*) et la saisir dans `BREVO_API_KEY`.

## 5. Cloudinary (images)

Créer un compte et renseigner `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` et `CLOUDINARY_API_SECRET` (tableau de bord Cloudinary). Sans ces trois variables, le téléversement d'images répond **503 `IMAGES_INDISPONIBLES`** ; le reste de l'application fonctionne.

## 6. Vérifications après déploiement

- `https://<service>/api/health` répond 200.
- La page d'accueil s'affiche.
- Une vitrine s'affiche, par exemple `https://<service>/b/mode-fanta` (avec la démo).
- L'aperçu du lien `/b/<slug>` (nom et logo de la boutique) apparaît dans le [débogueur de partage Facebook](https://developers.facebook.com/tools/debug/) ou en collant le lien dans WhatsApp.
- Un email de **mot de passe oublié** est bien reçu (valide Brevo, SPF et DKIM).
- Se connecter à `/admin` avec le compte administrateur.

## 7. Retour arrière

Dans Render, redéployer le commit précédent (*Manual Deploy > Deploy a specific commit*). **Les migrations ne sont pas annulées automatiquement** : si le déploiement fautif a appliqué une migration, évaluer à la main (sauvegarde Supabase, migration corrective) avant de revenir à un code incompatible avec le schéma.
