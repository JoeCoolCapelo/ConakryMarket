// Documentation technique — chapitres 1 à 9 (présentation, architecture, technologies, organisation, API, sécurité d'accès).
const { h1, h2, h3, p, liste, tableau, image, code, note } = require('../dsl.cjs');

module.exports = [
  h1('Informations sur le document'),
  h2('Objet'),
  p('Ce document décrit le fonctionnement technique de **ConakryMarket** tel qu\'il est implémenté sur la branche `refonte/multi-boutiques` (dernier commit audité : `6d3837c`, 18 décembre 2026). Il s\'adresse aux développeurs qui reprennent le projet, à l\'équipe qui l\'exploite en production et à toute personne chargée de l\'auditer.'),
  p('Chaque affirmation a été vérifiée dans le code source. Quand une fonctionnalité est incomplète, absente ou n\'a pas pu être vérifiée, le document le dit explicitement avec la mention **Implémenté**, **Partiel**, **Absent** ou **Non vérifié**.'),
  h2('Historique des versions'),
  tableau(['Version', 'Date', 'Auteur', 'Changements'], [
    ['1.0', '18/12/2026', 'Audit assisté (Claude Code)', 'Première version : audit complet de la branche refonte/multi-boutiques, captures réelles de l\'environnement local de démonstration, diagrammes.'],
  ], [1, 1.4, 2, 5]),
  h2('Sources utilisées'),
  liste([
    'Code source du dépôt (backend `conakrymarket-backend`, frontend `conakrymarket-frontend`, `render.yaml`, `.github/workflows/ci.yml`).',
    'Schéma Prisma et les 17 migrations SQL (`prisma/migrations`).',
    'Documents existants : `README.md`, `docs/deploiement.md`, cahier des charges `ConakryMarket_CahierDesCharges (1).docx`.',
    'Historique Git (232 commits, du 20/05/2026 au 18/12/2026) et branches `main`, `refonte/multi-boutiques`, `origin/master`.',
    'Captures d\'écran prises sur l\'application exécutée en local avec les boutiques de démonstration (données fictives).',
  ]),
  h2('Conventions'),
  tableau(['Mention', 'Signification'], [
    ['Implémenté', 'Présent dans le code, couvert par des tests ou vérifié à l\'exécution en local.'],
    ['Partiel', 'Présent mais incomplet : une partie de la promesse n\'est pas tenue (détail donné).'],
    ['Absent', 'Prévu (cahier des charges, réglage, libellé) mais non implémenté.'],
    ['Non vérifié', 'Dépend d\'un service externe ou de la production, non testable pendant l\'audit.'],
  ], [1, 4]),
  note('attention', 'Secrets', 'Aucune valeur secrète (mot de passe, jeton, clé API, URL de base de données) n\'apparaît dans ce document. Les variables d\'environnement sont décrites par leur nom et leur rôle uniquement.'),

  // ------------------------------------------------------------------
  h1('Présentation générale du projet'),
  p('ConakryMarket est une plateforme e-commerce **multi-boutiques** (SaaS) pensée pour les commerçants de Conakry. Un commerçant crée en quelques minutes sa boutique en ligne, accessible à l\'adresse `/b/<slug>`, qu\'il partage ensuite à ses clients, principalement par WhatsApp. La page d\'accueil de ConakryMarket ne liste **aucune boutique** : un acheteur arrive toujours par le lien d\'une boutique, et seul l\'administrateur voit la liste complète.'),
  p('Les acheteurs n\'ont pas de compte : ils parcourent la vitrine, remplissent un panier, passent commande avec leur nom, leur téléphone et leur adresse, puis suivent leur commande grâce à un lien personnel. Le paiement ne passe pas par la plateforme : il se fait à la livraison ou par transfert Orange Money / MTN MoMo vers le numéro du marchand.'),
  p('La plateforme se rémunère par **abonnement** : chaque boutique démarre par un essai gratuit, puis le marchand paie une formule (mensuelle ou annuelle) par Orange Money au numéro de la plateforme. Un administrateur valide le paiement, ce qui prolonge l\'abonnement.'),
  image('images/captures/01-accueil.jpg', 'Page d\'accueil publique de ConakryMarket (environnement local de démonstration).', 15),
  h2('Acteurs'),
  tableau(['Acteur', 'Compte', 'Ce qu\'il fait'], [
    ['Acheteur', 'Aucun (identifié par son téléphone et un lien de suivi)', 'Parcourt une vitrine, commande, suit sa commande, laisse un avis après livraison.'],
    ['Marchand', 'Compte `marchand` (email + mot de passe)', 'Gère sa boutique : vitrine, produits, catégories, promotions, commandes, clients, avis, statistiques, abonnement.'],
    ['Administrateur', 'Compte `admin` avec double authentification obligatoire', 'Valide les paiements d\'abonnement, gère les formules et les réglages, bloque ou débloque des boutiques, surveille les emails envoyés.'],
    ['Système', '—', 'Tâches planifiées : statuts d\'abonnement, expiration des commandes, envoi des notifications, purges.'],
  ], [1.2, 2, 4]),

  // ------------------------------------------------------------------
  h1('Objectifs et périmètre fonctionnel'),
  h2('Objectifs'),
  liste([
    'Permettre à un commerçant sans compétence technique de vendre en ligne avec un simple lien.',
    'Garantir l\'isolement strict des données entre boutiques (une boutique ne voit jamais les données d\'une autre).',
    'Rester utilisable sur des téléphones modestes et des connexions lentes (application installable, pages légères).',
    'S\'adapter aux usages locaux : paiement à la livraison, Orange Money, MTN MoMo, contact par WhatsApp.',
  ]),
  h2('Périmètre'),
  tableau(['Domaine', 'Inclus dans la version auditée', 'Hors périmètre'], [
    ['Vente', 'Vitrine publique, catalogue, fiche produit, panier, commande, suivi, avis', 'Comptes acheteurs, paiement en ligne par carte ou API mobile money'],
    ['Gestion marchand', 'Produits, catégories, images, stock, promotions, commandes, clients, avis, statistiques, reçus PDF', 'Gestion multi-utilisateurs d\'une même boutique, livreurs'],
    ['Plateforme', 'Abonnements, formules, réglages, blocage, statistiques globales, suivi des emails', 'Facturation automatique, domaine personnalisé effectif'],
    ['Notifications', 'Emails (Brevo), alertes WhatsApp à l\'administrateur (CallMeBot)', 'SMS, notifications push'],
  ], [1.2, 3, 2.4]),
  h2('État des fonctionnalités'),
  p('Le tableau suivant résume l\'état de chaque fonctionnalité vérifiée dans le code. Le détail est donné au chapitre « Modules fonctionnels ».'),
  tableau(['Fonctionnalité', 'État', 'Remarque'], [
    ['Inscription marchand + création de boutique en essai', 'Implémenté', 'Email de confirmation obligatoire avant ouverture de la vitrine.'],
    ['Connexion, mot de passe oublié, confirmation d\'email', 'Implémenté', 'Limiteurs de débit ; jetons à usage unique hachés en base.'],
    ['Double authentification (TOTP) administrateur', 'Implémenté', 'Obligatoire pour le rôle admin ; 10 codes de secours.'],
    ['Alertes de sécurité (échecs, nouvel appareil…)', 'Implémenté', 'Envoi WhatsApp : Non vérifié (dépend de CallMeBot).'],
    ['Accueil public sans liste de boutiques (accès par lien uniquement)', 'Implémenté', 'Seul « Mon espace » rappelle les boutiques déjà visitées sur ce téléphone.'],
    ['Vitrine, catalogue, recherche, filtres, tri', 'Implémenté', ''],
    ['Panier et commande sans compte', 'Implémenté', 'Panier stocké dans le navigateur.'],
    ['Paiement à la livraison / Orange Money / MTN MoMo', 'Partiel', 'Transfert manuel vers le numéro du marchand ; aucune vérification automatique du paiement.'],
    ['Suivi de commande par lien', 'Implémenté', ''],
    ['Avis après livraison', 'Implémenté', 'Un avis par produit et par commande livrée ; masquage par le marchand.'],
    ['Produits, catégories, images (Cloudinary), stock', 'Implémenté', 'Images : 503 si Cloudinary n\'est pas configuré.'],
    ['Promotions', 'Implémenté', 'Boutique, catégorie ou liste de produits ; 5 à 90 % ; 90 jours max.'],
    ['Commandes : statuts, historique, reçu PDF', 'Implémenté', 'Reçu disponible pour les commandes payées ou livrées.'],
    ['Clients de la boutique', 'Implémenté', 'Fiche créée automatiquement à la commande (clé : téléphone).'],
    ['Statistiques marchand', 'Implémenté', 'CA, commandes par statut, évolution, top produits, villes, stock critique.'],
    ['Abonnement : demande, validation, refus', 'Implémenté', 'Paiement manuel Orange Money vers la plateforme.'],
    ['Formule : limite de produits', 'Implémenté', 'Erreur 403 LIMITE_FORMULE.'],
    ['Formule : retrait de la mention ConakryMarket', 'Implémenté', ''],
    ['Formule : domaine personnalisé', 'Absent', 'Simple case à cocher, sans effet dans le code.'],
    ['Administration : boutiques, blocage, formules, réglages, statistiques, emails', 'Implémenté', ''],
    ['Emails transactionnels (Brevo)', 'Non vérifié', 'Implémenté et testé avec un faux transport ; envoi réel dépend de la clé Brevo en production.'],
    ['Application installable (PWA) et page hors ligne', 'Implémenté', ''],
    ['Aperçu de lien (Open Graph) des vitrines', 'Implémenté', ''],
  ], [3, 1.2, 3.6]),

  // ------------------------------------------------------------------
  h1('Architecture générale'),
  p('L\'application est un **monolithe modulaire** : un seul service Node.js (Express) expose l\'API REST sous `/api` et sert aussi le frontend React déjà compilé (dossier `dist`). La base de données est PostgreSQL (hébergée par Supabase en production), avec sécurité au niveau des lignes (RLS) pour isoler les boutiques.'),
  image('images/diagrammes/architecture-globale.png', 'Architecture globale : navigateur, service Render unique, PostgreSQL et services externes.'),
  h2('Composants'),
  tableau(['Composant', 'Rôle', 'Emplacement'], [
    ['Frontend React (SPA)', 'Interface acheteur, marchand et administrateur ; application installable (PWA).', '`conakrymarket-frontend/src`'],
    ['API Express', 'Routes REST, validation Zod, authentification JWT, règles métier.', '`conakrymarket-backend/src`'],
    ['Serveur web', 'Sert `dist/`, réécrit les routes de la SPA, injecte les balises Open Graph des vitrines.', '`src/web/frontend.js`, `src/web/openGraph.js`'],
    ['Prisma + PostgreSQL', 'Accès aux données ; politiques RLS par boutique.', '`prisma/schema.prisma`, `src/core/db`'],
    ['Tâches planifiées', 'Statuts d\'abonnement, expiration des commandes, envoi des notifications, purges.', '`src/jobs`'],
    ['Cloudinary', 'Stockage des images (produits, logo, bannières).', '`src/middlewares/upload.js`'],
    ['Brevo', 'Envoi des emails transactionnels.', '`src/jobs/notifications`'],
    ['CallMeBot', 'Alertes WhatsApp de sécurité vers l\'administrateur.', '`src/jobs/notifications`'],
  ], [1.6, 3.6, 2.4]),
  h2('Choix structurants'),
  liste([
    '**Un seul service** : le frontend et l\'API partagent la même origine, ce qui évite les problèmes CORS et simplifie le déploiement sur l\'offre gratuite de Render.',
    '**Isolation par RLS** : chaque requête d\'une boutique s\'exécute dans une transaction qui fixe `app.boutique_id` et prend le rôle restreint `app_user` (voir chapitre « Isolation multi-boutiques »).',
    '**File de notifications en base** : les emails sont insérés dans la table `notifications` dans la même transaction que l\'événement métier, puis envoyés par une tâche planifiée avec reprises.',
    '**Pas de paiement en ligne** : la plateforme enregistre une référence de transfert, un humain valide.',
  ]),

  // ------------------------------------------------------------------
  h1('Technologies et versions'),
  p('Les versions ci-dessous sont celles réellement installées (fichiers `package-lock.json`).'),
  h2('Backend'),
  tableau(['Technologie', 'Version', 'Usage'], [
    ['Node.js', '20 (production, `NODE_VERSION` dans render.yaml)', 'Exécution du serveur'],
    ['Express', '4.22.2', 'Serveur HTTP et routes'],
    ['Prisma / @prisma/client', '6.19.3', 'ORM, migrations'],
    ['PostgreSQL', '16 (tests et développement local, Docker) ; Supabase en production', 'Base de données avec RLS'],
    ['Zod', '4.6.7', 'Validation des entrées'],
    ['jsonwebtoken', '9.0.3', 'Jetons de session (HS256)'],
    ['bcryptjs', '2.4.3', 'Hachage des mots de passe'],
    ['helmet', '8.3.0', 'En-têtes de sécurité, CSP'],
    ['cors', '2.8.6', 'Origines autorisées'],
    ['express-rate-limit', '7.5.1', 'Limiteurs de débit'],
    ['multer', '1.4.5-lts.2', 'Réception des fichiers image'],
    ['cloudinary', '2.10.0', 'Stockage des images'],
    ['pdfkit', '0.17.2', 'Reçus PDF'],
    ['qrcode', '1.5.4', 'QR code d\'activation de la double authentification'],
    ['dotenv', '16.6.1', 'Chargement du fichier .env'],
    ['express-validator', '7.3.2', 'Déclaré mais **inutilisé** dans `src` (voir recommandations)'],
    ['Jest / supertest', '30.5.2 / 7.3.2', 'Tests'],
  ], [2, 2.2, 3]),
  h2('Frontend'),
  tableau(['Technologie', 'Version', 'Usage'], [
    ['React / React DOM', '18.3.1', 'Interface'],
    ['Vite', '5.4.21', 'Compilation et serveur de développement'],
    ['React Router', '7.18.8', 'Navigation'],
    ['Redux Toolkit / React Redux', '2.12.0 / 9.3.0', 'État global (session, panier)'],
    ['Axios', '1.22.0', 'Appels API'],
    ['Tailwind CSS', '3.4.19', 'Styles'],
    ['Chart.js / react-chartjs-2', '4.5.1 / 5.3.1', 'Graphiques des statistiques'],
    ['framer-motion', '12.39.0', 'Animations'],
    ['GSAP', '3.15.1', 'Animations de la page d\'accueil'],
    ['three', '0.187.0', 'Scène 3D de la page d\'accueil (chargée à la demande)'],
    ['react-hot-toast', '2.6.0', 'Messages éphémères'],
    ['react-icons', '4.12.0', 'Icônes'],
    ['Vitest / Testing Library', '2.1.9 / 16.3.3', 'Tests'],
  ], [2, 2.2, 3]),
  h2('Hébergement et services'),
  tableau(['Service', 'Rôle', 'Configuration'], [
    ['Render', 'Hébergement du service web (offre gratuite, région Francfort)', '`render.yaml`'],
    ['Supabase', 'PostgreSQL managé', '`DATABASE_URL` (pooler) et `DIRECT_URL` (migrations)'],
    ['Cloudinary', 'Images', '`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`'],
    ['Brevo', 'Emails', '`BREVO_API_KEY`, `BREVO_EXPEDITEUR_EMAIL`, `BREVO_EXPEDITEUR_NOM`'],
    ['CallMeBot', 'WhatsApp vers l\'administrateur', '`CALLMEBOT_TELEPHONE`, `CALLMEBOT_APIKEY`'],
    ['GitHub Actions', 'Intégration continue', '`.github/workflows/ci.yml`'],
  ], [1.4, 2.6, 3.6]),

  // ------------------------------------------------------------------
  h1('Organisation du frontend'),
  code(`
conakrymarket-frontend/
├─ public/            manifest.webmanifest, sw.js, hors-ligne.html, icônes
├─ scripts/           verifierBundle.js (contrôle du découpage du bundle)
└─ src/
   ├─ main.jsx, App.jsx   point d'entrée, fournisseurs Redux et routeur
   ├─ routes/             AppRoutes.jsx, Gardes.jsx (accès par rôle)
   ├─ layouts/            gabarits vitrine, tableau de bord, administration
   ├─ pages/              pages publiques, vitrine/, dashboard/, admin/
   ├─ components/         composants réutilisables par domaine
   ├─ store/              tranches Redux (authSlice, panier)
   ├─ services/           client Axios et appels API
   ├─ hooks/, utils/      utilitaires (compression d'image, formats, stockage)
   ├─ three/              scène 3D de la page d'accueil
   └─ test/               configuration Vitest`),
  h2('Routes de l\'interface'),
  tableau(['Chemin', 'Accès', 'Contenu'], [
    ['`/`', 'Public', 'Page d\'accueil, formules, chiffres, contact'],
    ['`/inscription`, `/connexion`, `/mot-de-passe-oublie`', 'Public', 'Comptes marchands'],
    ['`/confirmer-email`, `/reinitialiser-mot-de-passe[/:jeton]`', 'Public (lien reçu par email)', 'Confirmation, nouveau mot de passe'],
    ['`/conditions-generales`, `/confidentialite`', 'Public', 'Textes définis par l\'administrateur'],
    ['`/app`', 'Public', '« Mon espace » : boutiques visitées, coller un lien de boutique'],
    ['`/b/:slug`', 'Public', 'Vitrine : accueil, produits, fiche, panier, commande, confirmation, mes commandes, suivi'],
    ['`/dashboard/...`', 'Marchand', 'Tableau de bord, produits, catégories, promotions, commandes, clients, avis, réglages, abonnement, profil'],
    ['`/admin/...`', 'Administrateur', 'Statistiques, boutiques, paiements, formules, réglages, emails, profil'],
  ], [2.8, 1.6, 3.4]),
  h2('Stockage côté navigateur'),
  tableau(['Clé localStorage', 'Contenu'], [
    ['`token`, `utilisateur`', 'Session du marchand ou de l\'administrateur (JWT et profil).'],
    ['`panier:<slug>`', 'Panier d\'une boutique.'],
    ['`commandes:<slug>`', 'Les 20 dernières commandes passées sur cette boutique depuis ce téléphone (avec leur jeton de suivi).'],
  ], [2, 5]),
  note('info', 'Gardes de navigation', 'Les gardes du frontend (`Gardes.jsx`) ne sont qu\'un confort d\'affichage : toutes les autorisations sont revérifiées par l\'API à chaque requête.'),
  h2('Application installable'),
  p('Le fichier `manifest.webmanifest` et le service worker `sw.js` permettent d\'installer ConakryMarket sur l\'écran d\'accueil d\'un téléphone. En cas de coupure réseau, la page `hors-ligne.html` est affichée. La page « Mon espace » (`/app`) sert de point d\'entrée de l\'application installée.'),

  // ------------------------------------------------------------------
  h1('Organisation du backend'),
  code(`
conakrymarket-backend/
├─ server.js            démarrage HTTP et des tâches planifiées
├─ prisma/              schema.prisma, migrations/, seed.js, demo/
├─ scripts/             createAdmin.js, verifierConfig.js, verifierFormules.js
├─ assets/              logo utilisé par les reçus PDF
├─ legacy/              ancien code MongoDB, non utilisé (voir limites)
├─ tests/               67 fichiers de tests Jest
└─ src/
   ├─ app.js            assemblage Express (sécurité, routes, SPA)
   ├─ core/             config, jwt, totp, validation, db (Prisma, withBoutique)
   ├─ middlewares/      auth, resolveBoutique, gardes, upload, rateLimit, erreurs
   ├─ modules/          un dossier par domaine (routes, contrôleur, service, validation)
   ├─ jobs/             planificateur, statuts, expiration, notifications
   └─ web/              service du frontend, Open Graph`),
  h2('Modules métier'),
  tableau(['Module', 'Responsabilité'], [
    ['`auth`', 'Inscription, connexion, session, mots de passe, confirmation d\'email, double authentification, alertes de sécurité.'],
    ['`boutiques`', 'Paramètres de la boutique, adresse (slug), moyens de paiement, calcul du statut.'],
    ['`produits`, `categories`', 'Catalogue de la boutique.'],
    ['`promotions`', 'Réductions planifiées.'],
    ['`commandes`', 'Liste, détail, transitions de statut, reçu PDF.'],
    ['`clients`', 'Fiches clients de la boutique.'],
    ['`avis`', 'Avis des acheteurs et modération.'],
    ['`stats`', 'Statistiques du marchand.'],
    ['`abonnements`', 'Demandes de paiement, validation, refus, périodes.'],
    ['`vitrine`', 'API publique des boutiques et création des commandes.'],
    ['`admin`', 'Formules, réglages, boutiques, statistiques globales, notifications.'],
    ['`public`', 'Formules visibles, chiffres de la page d\'accueil, contact, pages légales.'],
    ['`notifications`', 'Événements et modèles d\'emails.'],
    ['`reglages`', 'Réglages de la plateforme et valeurs par défaut.'],
  ], [1.6, 5]),
  h2('Chaîne de traitement d\'une requête'),
  p('Pour l\'espace marchand, chaque requête traverse dans l\'ordre : `protect` (vérifie le JWT et recharge l\'utilisateur), `authorize(\'marchand\')`, `resolveBoutiqueFromUser` (charge la boutique et recalcule son statut), puis `gardeAbonnement` (refuse l\'accès si la boutique est bloquée ou suspendue, sauf pour les routes d\'abonnement). La validation Zod est appliquée avant le contrôleur, et toute erreur est mise en forme par `errorHandler`.'),
  h2('Format des erreurs'),
  code(`
{
  "status": "fail",              // "fail" (erreur client) ou "error" (erreur serveur)
  "code": "STOCK_INSUFFISANT",   // code stable, utilisable par le frontend
  "message": "…",                // message en français
  "details": { … }               // ou "erreurs": [ … ] pour une validation
}`),
  p('Les réponses d\'erreur ne sont jamais mises en cache. Une route inconnue sous `/api` renvoie 404 `ROUTE_INTROUVABLE`.'),

  // ------------------------------------------------------------------
  h1('Authentification'),
  h2('Session'),
  liste([
    'Le marchand ou l\'administrateur se connecte avec son email et son mot de passe (`POST /api/auth/connexion`).',
    'L\'API renvoie un **JWT HS256** signé avec `JWT_SECRET`, contenant l\'identifiant (`sub`) et le rôle. Durée : `JWT_EXPIRES_IN`, 7 jours par défaut.',
    'Le frontend envoie le jeton dans l\'en-tête `Authorization: Bearer <jeton>`.',
    '`protect` recharge l\'utilisateur à chaque requête et refuse un jeton émis **avant le dernier changement de mot de passe**, ou un jeton administrateur sans double authentification ou émis avant son activation.',
  ]),
  h2('Mots de passe'),
  liste([
    'Longueur : 8 à 72 caractères ; hachage bcrypt.',
    'Mot de passe oublié : jeton à usage unique valable **1 heure**, haché en base ; 5 demandes par heure au plus et 2 minutes entre deux demandes.',
    'Changement de mot de passe : invalide toutes les sessions précédentes et envoie une notification.',
  ]),
  h2('Confirmation de l\'email'),
  p('À l\'inscription, un lien de confirmation valable **48 heures** est envoyé. Tant que l\'email du propriétaire n\'est pas confirmé, la vitrine de la boutique n\'est pas accessible au public. Le marchand peut redemander un lien (`POST /api/auth/renvoyer-confirmation`).'),
  h2('Double authentification des administrateurs'),
  image('images/diagrammes/sequence-connexion-admin.png', 'Séquence de connexion d\'un administrateur avec double authentification.'),
  liste([
    'Obligatoire pour le rôle `admin` : après le mot de passe, l\'API renvoie un `jeton_2fa` valable 5 minutes au lieu d\'une session.',
    'Première fois : `POST /api/auth/2fa/preparer` (QR code) puis `POST /api/auth/2fa/activer` avec un code de l\'application d\'authentification ; 10 codes de secours sont alors fournis.',
    'Ensuite : `POST /api/auth/2fa/verifier` avec un code TOTP ou un code de secours (à usage unique). Protection contre le rejeu du même code et blocage après 5 échecs.',
    'Le secret TOTP est chiffré en base (AES-256-GCM) avec une clé dérivée de `JWT_SECRET` (HKDF).',
  ]),
  h2('Alertes de sécurité'),
  tableau(['Événement', 'Réaction'], [
    ['5 échecs de mot de passe sur un compte en 1 heure', 'Email au titulaire ; WhatsApp à l\'administrateur si le compte visé est un admin.'],
    ['20 échecs sur toute la plateforme en 10 minutes', 'Alerte « attaque de masse » à l\'administrateur.'],
    ['Connexion depuis un nouvel appareil', 'Email au titulaire (empreinte d\'appareil mémorisée, 10 au plus).'],
    ['Changement de téléphone, de mot de passe, activation ou désactivation de la 2FA', 'Email au titulaire ; WhatsApp si la 2FA d\'un admin est désactivée.'],
  ], [3, 4]),
  p('Les traces d\'échecs de connexion (`echecs_connexion`) sont purgées après 30 jours.'),

  // ------------------------------------------------------------------
  h1('Rôles et permissions'),
  tableau(['Action', 'Acheteur (sans compte)', 'Marchand', 'Administrateur'], [
    ['Voir une vitrine disponible', 'Oui', 'Oui', 'Oui'],
    ['Passer une commande', 'Oui', 'Oui (comme acheteur)', 'Oui (comme acheteur)'],
    ['Suivre une commande', 'Avec le lien de suivi', '—', '—'],
    ['Laisser un avis', 'Commande livrée, via le lien de suivi', '—', '—'],
    ['Gérer produits, catégories, promotions', 'Non', 'Sa boutique uniquement', 'Non'],
    ['Gérer les commandes et clients', 'Non', 'Sa boutique uniquement', 'Non (voit les totaux)'],
    ['Demander un abonnement', 'Non', 'Oui (même suspendu)', '—'],
    ['Valider ou refuser un paiement', 'Non', 'Non', 'Oui'],
    ['Bloquer / débloquer une boutique', 'Non', 'Non', 'Oui'],
    ['Formules et réglages de la plateforme', 'Non', 'Non', 'Oui'],
    ['Consulter et renvoyer les emails', 'Non', 'Non', 'Oui'],
  ], [2.6, 1.8, 1.8, 1.8]),
  note('info', 'Effet du statut de la boutique', [
    'Boutique **suspendue** (abonnement expiré) : l\'espace marchand ne donne accès qu\'à la page Abonnement ; la vitrine est fermée au public.',
    'Boutique **bloquée** par l\'administrateur : l\'espace marchand affiche la page « Boutique bloquée » avec le motif ; aucune demande d\'abonnement n\'est possible ; la vitrine est fermée.',
  ]),
];
