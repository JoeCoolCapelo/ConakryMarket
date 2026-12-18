// Documentation technique — configuration, installation, exploitation, sécurité, limites, annexes.
const { h1, h2, h3, p, liste, etapes, tableau, code, note } = require('../dsl.cjs');

module.exports = [
  h1('Variables d\'environnement'),
  p('Le backend lit sa configuration dans `src/core/config.js`, qui refuse de démarrer si une valeur obligatoire manque. La commande `npm run config:verifier` liste les variables présentes ou absentes **sans jamais afficher leur valeur**. Les modèles sont `conakrymarket-backend/.env.example` et `conakrymarket-frontend/.env.example`.'),
  h2('Backend'),
  tableau(['Variable', 'Obligatoire', 'Défaut', 'Rôle'], [
    ['`DATABASE_URL`', 'Oui', '—', 'Connexion PostgreSQL utilisée par l\'application (pooler Supabase en production).'],
    ['`DIRECT_URL`', 'Pour les migrations', '—', 'Connexion directe utilisée par `prisma migrate deploy`.'],
    ['`JWT_SECRET`', 'Oui', '—', 'Clé de signature des jetons ; 32 caractères au moins hors tests. Générée par Render en production.'],
    ['`JWT_EXPIRES_IN`', 'Non', '7d', 'Durée de vie des sessions.'],
    ['`NODE_ENV`', 'Non', 'production si absent', '`development`, `test` ou `production`.'],
    ['`PORT`', 'Non', '5000', 'Port HTTP.'],
    ['`FRONTEND_URL`', 'Oui en production', 'http://localhost:5173', 'Adresse publique utilisée dans les liens des emails.'],
    ['`CORS_ORIGINS`', 'Non', 'vide', 'Origines externes autorisées (inutile si le backend sert le frontend).'],
    ['`FRONTEND_DIST`', 'Non', '../conakrymarket-frontend/dist', 'Dossier du frontend compilé.'],
    ['`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`', 'Non', '—', 'Envoi d\'images ; sans elles, 503 `IMAGES_INDISPONIBLES`.'],
    ['`BREVO_API_KEY`', 'Non', '—', 'Envoi des emails ; sans elle, les emails sont écrits dans les journaux.'],
    ['`BREVO_EXPEDITEUR_EMAIL`', 'Si `BREVO_API_KEY`', '—', 'Adresse expéditrice vérifiée chez Brevo.'],
    ['`BREVO_EXPEDITEUR_NOM`', 'Non', 'ConakryMarket', 'Nom affiché de l\'expéditeur.'],
    ['`CALLMEBOT_TELEPHONE`, `CALLMEBOT_APIKEY`', 'Les deux ou aucune', '—', 'Alertes WhatsApp de sécurité vers l\'administrateur.'],
    ['`TACHES_ACTIVES`', 'Non', 'actives (sauf en test)', '`false` pour désactiver les tâches planifiées.'],
    ['`COMMANDE_EXPIRATION_HEURES`', 'Non', '72', 'Délai d\'annulation automatique des commandes nouvelles.'],
    ['`RATE_LIMIT_*`', 'Non', 'voir chapitre Sécurité', 'Réglage des limiteurs de débit.'],
    ['`ADMIN_EMAIL`, `ADMIN_PASSWORD`', 'Non', '—', 'Création d\'un administrateur par le seed ou `createAdmin.js`.'],
    ['`SEED_DEMO`, `DEMO_PASSWORD`', 'Non', '—', 'Boutiques de démonstration (refusées en production sans `SEED_DEMO=true`).'],
  ], [2.6, 1.3, 1.5, 3.2]),
  h2('Frontend'),
  tableau(['Variable', 'Rôle'], [
    ['`VITE_API_URL`', 'Cible du proxy `/api` du serveur de développement Vite (par défaut le backend local sur le port 5000).'],
  ], [2, 5]),
  note('attention', 'Fichiers .env', [
    'Ne jamais versionner un fichier `.env` contenant des valeurs réelles. Le `.gitignore` du backend exclut `.env` ; seul `.env.test` (base de test locale jetable) est versionné.',
    'En production, les valeurs sensibles sont saisies dans Render (`sync: false`) et ne quittent pas le tableau de bord.',
  ]),

  // ------------------------------------------------------------------
  h1('Installation locale'),
  h2('Prérequis'),
  liste([
    'Node.js 20 ou plus récent et npm.',
    'PostgreSQL 16 pour la base de développement (locale ou conteneur).',
    'Docker, pour la base de test (`docker-compose.test.yml`, port 54329).',
    'Git.',
  ]),
  h2('Étapes'),
  etapes([
    'Cloner le dépôt et se placer sur la branche `refonte/multi-boutiques`.',
    'Backend : `cd conakrymarket-backend`, `npm install`, puis copier `.env.example` en `.env` et renseigner au minimum `DATABASE_URL`, `DIRECT_URL` et `JWT_SECRET`.',
    'Créer le schéma : `npm run db:migrate` (applique les migrations avec `prisma migrate deploy`).',
    'Données de base : `npm run db:seed` (formules Starter et Pro, réglages ; idempotent). Avec `DEMO_PASSWORD` défini et `NODE_ENV=development`, les boutiques de démonstration sont aussi créées.',
    'Administrateur : définir `ADMIN_PASSWORD` dans la session, puis `npm run admin:create -- --email <adresse> --nom "Admin"`. La double authentification est demandée à la première connexion.',
    'Frontend : `cd conakrymarket-frontend`, `npm install`.',
    'Vérifier la configuration : `npm run config:verifier` dans le backend.',
  ]),
  note('astuce', 'Boutiques de démonstration', 'Le seed crée `mode-fanta`, `tech-kaloum`, `marche-madina` (actives) et `essai-demo` (en essai). Leurs comptes se terminent par `@demo.conakrymarket.test` et ne reçoivent jamais d\'email.'),

  // ------------------------------------------------------------------
  h1('Lancement de l\'application'),
  h2('Mode développement'),
  code(`
# Terminal 1 — API sur http://localhost:5000
cd conakrymarket-backend
npm run dev            # nodemon : redémarre à chaque modification

# Terminal 2 — interface sur http://localhost:5173
cd conakrymarket-frontend
npm run dev            # Vite ; /api est redirigé vers le backend`),
  h2('Mode « production locale »'),
  p('Pour tester comme en production avec un seul service :'),
  code(`
cd conakrymarket-frontend && npm run build      # produit dist/
cd ../conakrymarket-backend && npm start        # sert l'API et dist/ sur le port 5000`),
  p('Les captures d\'écran de ce document ont été prises dans ce mode, sur `http://localhost:5000`, avec la base de développement et les boutiques de démonstration.'),

  // ------------------------------------------------------------------
  h1('Migrations et base de données'),
  liste([
    'Les migrations sont des fichiers SQL versionnés dans `prisma/migrations` (17 migrations). Elles contiennent aussi les politiques RLS, le rôle `app_user`, les clés composites et les contraintes de vérification que Prisma ne sait pas exprimer.',
    'Appliquer : `npm run db:migrate` (`prisma migrate deploy`). En production, cette commande est exécutée à la fin du build Render.',
    'Créer une nouvelle migration en développement : modifier `schema.prisma`, puis `npx prisma migrate dev --name <nom>` sur la base de développement ; relire le SQL généré et y ajouter les éléments RLS si une table de boutique est créée.',
    'Après une modification du schéma : `npx prisma generate` (arrêter d\'abord le serveur qui verrouille le client sous Windows).',
  ]),
  note('attention', 'Commandes dangereuses', [
    'Ne jamais lancer `prisma migrate reset` ni `prisma migrate dev` sur une base contenant des données réelles : elles peuvent effacer la base.',
    'Ne jamais utiliser la base de test comme base « shadow » de Prisma.',
    'Les migrations ne sont pas annulées automatiquement lors d\'un retour arrière du code.',
  ]),
  p('Le script `scripts/verifierFormules.js` contrôle la cohérence des formules avant la migration `formules_nom_unique` sur une base existante (voir `docs/deploiement.md`).'),

  // ------------------------------------------------------------------
  h1('Tests'),
  tableau(['Partie', 'Outil', 'Volume', 'Commande'], [
    ['Backend', 'Jest 30 + supertest, PostgreSQL 16 réel (Docker)', '67 fichiers, environ 680 tests', '`npm run db:test:up` puis `npm test`'],
    ['Frontend', 'Vitest 2 + Testing Library (jsdom)', '53 fichiers, environ 420 tests', '`npm test`'],
    ['Bundle', 'Script maison', 'Taille et découpage', '`npm run build` puis `npm run verifier:bundle`'],
  ], [1.2, 2.6, 2, 2.4]),
  h2('Organisation des tests backend'),
  tableau(['Dossier', 'Contenu'], [
    ['`tests/core`, `tests/middlewares`', 'Configuration, JWT, TOTP, validation, gardes.'],
    ['`tests/db`', 'RLS, clés composites, imports autorisés de `prismaAdmin`.'],
    ['`tests/modules`', 'Chaque module métier (routes et services).'],
    ['`tests/parcours`', 'Scénarios de bout en bout (inscription → commande → livraison → avis, abonnement…).'],
    ['`tests/jobs`', 'Tâches planifiées et notifications.'],
    ['`tests/web`', 'Service du frontend et Open Graph.'],
  ], [2.4, 5]),
  h2('Intégration continue'),
  p('`.github/workflows/ci.yml` lance à chaque envoi : backend (`npm ci`, `prisma generate`, `npm test` avec un service PostgreSQL 16), puis frontend (`npm test`, `npm run build`, `npm run verifier:bundle`).'),
  note('statut', undefined, 'Les suites de tests n\'ont pas été relancées pendant la rédaction de ce document ; les volumes indiqués proviennent du décompte des fichiers et de la dernière exécution connue.'),

  // ------------------------------------------------------------------
  h1('Build et déploiement'),
  p('Le déploiement est décrit dans `render.yaml` (blueprint Render) et détaillé dans `docs/deploiement.md`.'),
  tableau(['Élément', 'Valeur'], [
    ['Service', 'Web, Node, offre gratuite, région Francfort'],
    ['Build', 'Frontend : `npm ci --include=dev && npm run build` ; backend : `npm ci --include=dev && npx prisma generate && npx prisma migrate deploy`'],
    ['Démarrage', '`cd conakrymarket-backend && node server.js`'],
    ['Contrôle de santé', '`/api/health` (200 `{"status":"ok"}`, 503 `DB_INDISPONIBLE`)'],
    ['Déclenchement', 'Automatique à chaque envoi sur la branche configurée'],
  ], [1.6, 5]),
  h2('Premier déploiement'),
  etapes([
    'Supabase : créer le projet (région Francfort), relever les chaînes de connexion pooler et directe.',
    'Render : *New > Blueprint*, choisir le dépôt et la branche, saisir les variables `sync: false`.',
    'Attendre la fin du build (migrations comprises) et vérifier `/api/health`.',
    'Lancer le seed (formules, réglages) et créer l\'administrateur depuis un poste de confiance, en suivant `docs/deploiement.md` (ne jamais utiliser le `.env` local).',
    'Se connecter à `/admin`, activer la double authentification, renseigner le numéro Orange Money de la plateforme et les textes légaux.',
  ]),
  h2('Retour arrière'),
  p('Dans Render : *Manual Deploy > Deploy a specific commit*. Si le déploiement fautif a appliqué une migration, évaluer d\'abord la compatibilité du schéma (sauvegarde, migration corrective).'),

  // ------------------------------------------------------------------
  h1('Configuration de production'),
  liste([
    '`NODE_ENV=production` : `FRONTEND_URL` obligatoire, `JWT_SECRET` de 32 caractères au moins, démonstration refusée sans `SEED_DEMO=true`.',
    '`TACHES_ACTIVES=true` : tâches planifiées actives.',
    '`trust proxy` réglé sur 1 : l\'adresse IP du client est lue derrière le proxy Render (limiteurs de débit).',
    'Brevo : domaine expéditeur validé (SPF, DKIM, DMARC conseillé).',
    'Offre gratuite Render : l\'instance s\'endort après environ 15 minutes sans trafic ; les tâches planifiées sont alors suspendues et le premier chargement est lent. Une offre payante est conseillée pour une exploitation réelle.',
  ]),
  note('statut', undefined, 'La configuration effective de production (valeurs saisies dans Render, Supabase, Brevo) n\'a pas été inspectée pendant l\'audit : **Non vérifié**. Seul le contrôle de santé public a été constaté en état 200.'),

  // ------------------------------------------------------------------
  h1('Sécurité'),
  h2('Mesures en place'),
  tableau(['Domaine', 'Mesure'], [
    ['Isolation', 'RLS PostgreSQL, rôle `app_user`, clés composites, contrôle des imports de `prismaAdmin`.'],
    ['Authentification', 'bcrypt, JWT HS256, révocation au changement de mot de passe, 2FA TOTP obligatoire pour les admins, jetons d\'email hachés à usage unique.'],
    ['Surveillance', 'Alertes sur échecs répétés, attaque de masse, nouvel appareil, changements sensibles.'],
    ['Entrées', 'Validation Zod stricte (champs inconnus refusés), corps JSON de 100 ko max, images limitées à 5 Mo et 3 types.'],
    ['En-têtes', 'helmet : CSP restrictive (images limitées à l\'origine, `data:`, Cloudinary et Unsplash ; `frame-ancestors none`).'],
    ['Débit', 'Connexion 10 / 15 min, inscription 5 / h, commandes 30 / 15 min, avis 30 / 15 min, lecture des vitrines 300 / min.'],
    ['Montants', 'Prix recalculés côté serveur, total attendu comparé, stock décrémenté de façon atomique.'],
    ['Open Graph', 'Valeurs échappées avant injection dans le HTML.'],
  ], [1.4, 5.4]),
  h2('Audit des secrets'),
  p('Le dépôt et son historique ont été inspectés à la recherche de secrets. Les valeurs trouvées ne sont pas reproduites ici.'),
  tableau(['Constat', 'Risque', 'Recommandation'], [
    ['`conakrymarket-backend/.env` et `identifiants-test.local.txt` : présents sur le poste, ignorés par Git, jamais versionnés.', 'Aucun pour le dépôt.', 'Garder ces fichiers hors du dépôt et hors des sauvegardes partagées.'],
    ['`conakrymarket-backend/.env.test` versionné : base de test locale jetable et clé JWT de test.', 'Faible : valeurs de test uniquement.', 'Ne jamais réutiliser cette clé ailleurs.'],
    ['`conakrymarket-frontend/.env` versionné autrefois (2 commits), contenant uniquement l\'URL de l\'API.', 'Nul (pas de secret).', 'Aucune action.'],
    ['Branche historique `origin/master` (ancienne version MongoDB) : `.env.example` et `README` contiennent un `JWT_SECRET` et trois valeurs Cloudinary.', 'Les valeurs ont la forme de textes d\'exemple, mais l\'audit ne peut pas prouver qu\'elles n\'ont jamais été réelles.', 'Par précaution : régénérer les clés du compte Cloudinary si ces valeurs ont été utilisées, ne jamais réutiliser cette phrase comme `JWT_SECRET`, et envisager de supprimer ou nettoyer la branche `master`.'],
    ['`conakrymarket-backend/public/uploads/profiles/` : 3 photos de profil de l\'ancienne version versionnées.', 'Données personnelles possibles dans l\'historique.', 'Vérifier leur origine ; les retirer du dépôt si elles représentent de vraies personnes.'],
  ], [3, 2, 3]),
  p('Aucune clé Brevo, AWS, Stripe, CallMeBot ni clé privée n\'a été détectée.'),

  // ------------------------------------------------------------------
  h1('Maintenance et dépannage'),
  tableau(['Symptôme', 'Cause probable', 'Action'], [
    ['Le serveur refuse de démarrer', 'Variable obligatoire absente ou `JWT_SECRET` trop court', '`npm run config:verifier` (n\'affiche aucune valeur).'],
    ['`/api/health` répond 503 `DB_INDISPONIBLE`', 'Base inaccessible (URL, mot de passe, pooler)', 'Vérifier `DATABASE_URL` dans Render et l\'état de Supabase.'],
    ['Envoi d\'image : 503 `IMAGES_INDISPONIBLES`', 'Cloudinary non configuré', 'Renseigner les trois variables Cloudinary.'],
    ['Aucun email reçu', '`BREVO_API_KEY` absente, domaine non validé, ou instance endormie', 'Page Admin > Emails : statut et erreur de chaque envoi ; bouton Renvoyer.'],
    ['Abonnement : 503 `PAIEMENT_NON_CONFIGURE`', 'Numéro Orange Money de la plateforme vide', 'Admin > Réglages.'],
    ['Vitrine « indisponible »', 'Email du propriétaire non confirmé, boutique suspendue ou bloquée', 'Admin > Boutiques > fiche de la boutique.'],
    ['Commande refusée 409 `PRIX_MODIFIE`', 'Prix ou promotion changé depuis l\'ouverture du panier', 'Le client recharge le panier et valide à nouveau.'],
    ['Tâches non exécutées', '`TACHES_ACTIVES=false` ou instance gratuite endormie', 'Retirer la valeur false ; passer à une offre payante.'],
    ['`prisma generate` échoue sous Windows', 'Client Prisma verrouillé par un serveur en cours', 'Arrêter le serveur puis relancer.'],
  ], [2.4, 2.4, 3]),
  h2('Opérations courantes'),
  liste([
    'Renvoyer un email en échec : Admin > Emails > Renvoyer.',
    'Débloquer une boutique : Admin > Boutiques > fiche > Débloquer.',
    'Mettre à jour les dépendances : `npm outdated`, mise à jour ciblée, puis tests complets et build.',
    'Surveiller les journaux Render (erreurs 5xx, échecs d\'envoi).',
  ]),

  // ------------------------------------------------------------------
  h1('Sauvegarde et restauration'),
  p('Le code ne contient aucun mécanisme de sauvegarde : la protection des données repose sur l\'hébergeur de la base.'),
  liste([
    '**Base de données** : Supabase réalise des sauvegardes quotidiennes selon l\'offre souscrite (restauration à un instant donné sur les offres supérieures). Vérifier dans le tableau de bord Supabase la fréquence et la durée de rétention réellement disponibles.',
    '**Export manuel** recommandé avant toute migration sensible : `pg_dump` avec la connexion directe, stocké hors du poste de développement et chiffré.',
    '**Images** : stockées chez Cloudinary ; la base ne contient que leurs URL.',
    '**Code** : dépôt Git distant.',
  ]),
  h2('Restauration'),
  etapes([
    'Mettre le service en maintenance (suspendre le service Render).',
    'Restaurer la base depuis Supabase ou importer un export `pg_dump` dans une base neuve.',
    'Vérifier que les migrations appliquées correspondent au code déployé (`prisma migrate status`).',
    'Relancer le service et contrôler `/api/health`, une vitrine et la connexion administrateur.',
  ]),
  note('statut', undefined, 'Sauvegardes de production : **Non vérifié** (configuration Supabase non inspectée).'),

  // ------------------------------------------------------------------
  h1('Limites connues et recommandations'),
  h2('Limites'),
  tableau(['Limite', 'Conséquence'], [
    ['Pas de paiement en ligne ni de vérification automatique', 'Le marchand et l\'administrateur valident à la main ; risque d\'erreur ou de fraude sur les références.'],
    ['Option « domaine personnalisé » sans effet', 'Promesse commerciale non tenue si elle est affichée aux marchands.'],
    ['Pas de compte acheteur', 'L\'historique des commandes dépend du téléphone (20 dernières par boutique) et du lien de suivi.'],
    ['Un seul utilisateur par boutique', 'Pas de délégation à un employé.'],
    ['Offre gratuite Render', 'Mise en veille, tâches suspendues, premier chargement lent.'],
    ['Pas de suppression de boutique depuis l\'administration', 'Suppression uniquement en SQL.'],
    ['Code historique `legacy/` et branche `master`', 'Confusion possible avec l\'ancienne version MongoDB.'],
    ['Dépendance `express-validator` inutilisée', 'Poids et surface d\'attaque inutiles.'],
    ['Réglage `boutiques_vitrines` encore accepté par l\'API', 'Vestige de l\'ancienne liste de boutiques à la une : enregistré mais sans effet, et absent de la page Réglages de l\'administration.'],
  ], [2.6, 4]),
  h2('Recommandations'),
  etapes([
    'Passer le service Render sur une offre payante avant l\'ouverture au public.',
    'Masquer l\'option « domaine personnalisé » des formules ou l\'implémenter.',
    'Vérifier et documenter les sauvegardes Supabase ; tester une restauration.',
    'Traiter les constats de l\'audit des secrets (branche `master`, photos de profil).',
    'Retirer le réglage `boutiques_vitrines` du backend.',
    'Retirer `express-validator` et archiver le dossier `legacy/` hors de la branche principale.',
    'Étudier une intégration de paiement mobile money (API Orange Money) pour automatiser la validation.',
    'Ajouter une suppression de boutique contrôlée dans l\'administration.',
  ]),

  // ------------------------------------------------------------------
  h1('Écarts avec le cahier des charges et la documentation existante'),
  p('Le cahier des charges fourni (`ConakryMarket_CahierDesCharges (1).docx`) décrit un projet académique « NoSQL » construit sur MongoDB et Mongoose. La branche auditée est une refonte complète : la plupart des écarts sont des choix assumés, mais le cahier des charges ne reflète plus l\'application.'),
  tableau(['Cahier des charges', 'Implémentation actuelle', 'Statut'], [
    ['MongoDB + Mongoose, pipelines d\'agrégation', 'PostgreSQL + Prisma, agrégations SQL', 'Remplacé'],
    ['Boutique unique', 'Plateforme multi-boutiques avec abonnements', 'Remplacé'],
    ['Rôles client et vendeur avec comptes', 'Acheteur sans compte, marchand, administrateur', 'Remplacé'],
    ['Attributs spécifiques par catégorie', 'Caractéristiques libres (nom / valeur) par produit', 'Partiel'],
    ['Paiement par carte', 'Livraison, Orange Money, MTN MoMo (manuel)', 'Absent (carte)'],
    ['Compteur « avis utile »', 'Non implémenté', 'Absent'],
    ['Statuts en_attente / livré / annulé', 'nouvelle / confirmée / payée / livrée / annulée', 'Remplacé'],
    ['Routes `/api/produits`, `/api/commandes`, `/api/dashboard/*`', 'Routes `/api/vitrine`, `/api/marchand`, `/api/admin`', 'Remplacé'],
    ['Graphiques Chart.js', 'Chart.js 4 dans les statistiques', 'Implémenté'],
  ], [2.6, 3, 1.2]),
  h2('Incohérences dans la documentation du dépôt'),
  liste([
    '`docs/deploiement.md` demande de passer `plan: starter` à `plan: free` et de retirer `preDeployCommand` : `render.yaml` est déjà en `plan: free` avec les migrations dans le build. Le texte décrit donc une étape déjà faite.',
    '`docs/deploiement.md` appelle `node scripts/createAdmin.js` alors que le `README.md` utilise `npm run admin:create` : les deux sont équivalents.',
    '`docs/deploiement.md` demande de vider le réglage `boutiques_vitrines` « depuis l\'administration » : ce réglage n\'est plus affiché dans l\'administration et n\'a plus d\'effet, l\'accueil ne listant aucune boutique.',
    'Le dossier `conakrymarket-backend/legacy/` et la branche `origin/master` contiennent l\'ancienne version MongoDB, non référencée par le code actuel.',
  ]),

  // ------------------------------------------------------------------
  h1('Glossaire'),
  tableau(['Terme', 'Définition'], [
    ['Boutique', 'Espace de vente d\'un marchand, avec sa vitrine publique `/b/<slug>`.'],
    ['Slug', 'Partie de l\'adresse qui identifie la boutique (ex. `mode-fanta`).'],
    ['Vitrine', 'Partie publique d\'une boutique, visible par les acheteurs.'],
    ['Formule', 'Offre d\'abonnement (ex. Starter, Pro) avec prix et options.'],
    ['Essai', 'Période gratuite de découverte, 14 jours par défaut.'],
    ['RLS', 'Row Level Security : filtrage des lignes par PostgreSQL lui-même.'],
    ['JWT', 'Jeton signé qui prouve l\'identité d\'un utilisateur connecté.'],
    ['TOTP / 2FA', 'Code à 6 chiffres renouvelé toutes les 30 secondes par une application d\'authentification ; double authentification.'],
    ['Seed', 'Script qui insère les données de base (formules, réglages, démonstration).'],
    ['Migration', 'Fichier SQL versionné qui fait évoluer le schéma de la base.'],
    ['PWA', 'Application web installable sur l\'écran d\'accueil d\'un téléphone.'],
    ['Open Graph', 'Balises qui produisent l\'aperçu d\'un lien partagé (WhatsApp, Facebook).'],
    ['GNF', 'Franc guinéen.'],
    ['Brevo, Cloudinary, CallMeBot', 'Services externes d\'email, d\'images et de messages WhatsApp.'],
  ], [1.6, 5]),
];
