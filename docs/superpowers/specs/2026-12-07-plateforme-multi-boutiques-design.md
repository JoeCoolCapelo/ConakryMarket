# ConakryMarket — Plateforme multi-boutiques (conception)

Date : 2026-12-07 · Statut : en attente d’approbation (relecture faite)

## 1. Intention

Transformer ConakryMarket, aujourd'hui une place de marché unique (un catalogue partagé par tous les vendeurs), en **plateforme de boutiques en ligne vendable** (modèle type Shopify, adapté à Conakry) :

- N'importe quel commerçant s'inscrit et crée **sa** boutique.
- Chaque boutique a **son propre lien** (`conakrymarket.com/b/<slug>`) qu'il donne à ses clients.
- Le client qui ouvre ce lien ne voit **que cette boutique** : pour lui c'est le site du commerçant.
- Le propriétaire de la plateforme (le concepteur) gagne de l'argent via les **abonnements payés par les boutiques**. Il ne touche jamais à l'argent des ventes.

**Pourquoi** : en faire un produit commercialisable auprès des commerçants guinéens, robuste en production, sans risque légal lié à l'encaissement pour autrui.

## 2. Objectifs

1. Multi-boutiques avec **isolation stricte des données** entre boutiques (produits, catégories, commandes, clients, avis, statistiques).
2. Vitrine publique par boutique à `/b/<slug>`, aux couleurs/nom/logo de la boutique, avec aperçu correct quand le lien est partagé sur WhatsApp/Facebook (balises Open Graph).
3. Commande **sans compte client** (nom, téléphone, adresse) + suivi de commande par lien.
4. Paiement **hors plateforme** : espèces à la livraison ou Orange Money / MTN sur le numéro du commerçant. Le commerçant fait avancer la commande : `nouvelle → confirmée → payée → livrée` (ou `annulée`).
5. Catégories et caractéristiques produit **libres, propres à chaque boutique**.
6. **Formules d'abonnement** (Starter, Pro, …) configurables par l'admin plateforme (prix mensuel/annuel, limite de produits, options), avec application des limites dans le code.
7. **Coupure d'accès si abonnement impayé** (voir §6.5).
8. Page d'accueil publique `/` refondue **dans son contenu** pour vendre la plateforme aux commerçants (« Créez votre boutique »), **sans toucher au design** (mêmes couleurs, typographies, composants, animations).
9. Durcissement production : sécurité, validation, tests automatiques, images 100 % Cloudinary, notifications par email, base PostgreSQL (Supabase) avec isolation par Row-Level Security.

## 3. Non-objectifs (pour cette version)

- Catalogue global mélangeant les boutiques (abandonné volontairement).
- Paiement en ligne intégré (CinetPay/PayDunya) et encaissement par la plateforme / commissions.
- Sous-domaines (`slug.conakrymarket.com`) et domaines personnalisés : **prévus dans l'architecture** (résolution de la boutique isolée dans une fonction), mais non livrés.
- Réécriture en TypeScript, Next.js ou PostgreSQL.
- Application mobile native.
- Thèmes de boutique multiples : une boutique personnalise nom, logo, bannière, couleur principale, coordonnées ; pas de choix de mise en page.

## 4. Anti-objectifs (échec même si « ça marche »)

- **Une boutique voit ou modifie les données d'une autre** (produit, commande, client, statistique). C'est le pire échec possible.
- Le design actuel est dégradé ou remplacé.
- Un commerçant impayé peut encore vendre ou gérer sa boutique.
- Un client doit créer un compte pour commander.
- La plateforme prend en charge l'argent des ventes.
- Perte des données existantes lors de la migration.

## 5. Approches considérées

| Approche | Pour | Contre |
|---|---|---|
| **1. Faire évoluer et restructurer l’existant** (Express + React/Vite conservés ; données passées sur PostgreSQL/Supabase) — **CHOISIE** | Le plus rapide à vendre ; design conservé tel quel ; code connu du concepteur | Reste en JavaScript |
| 2. Réécriture Next.js + TypeScript + PostgreSQL | Stack la plus « pro », SSR natif | 2 à 3× plus long, design à reporter composant par composant, risque d'abîmer le design |
| 3. Approche 1 + migration progressive TypeScript | Moins de bugs à long terme | Ralentit le lancement commercial |

Choix du concepteur : **approche 1**. Le seul avantage décisif de l'approche 2 pour ce cas (aperçu des liens partagés) est couvert par une injection serveur des balises Open Graph (§7.6).

## 6. Conception fonctionnelle

### 6.1 Acteurs et espaces

| Acteur | Espace | Accès |
|---|---|---|
| Visiteur / commerçant prospect | `/` (page commerciale), `/inscription`, `/connexion` | Public |
| Client d'une boutique | `/b/<slug>/…` | Public, sans compte |
| Propriétaire de boutique (ex-« vendeur ») | `/dashboard/…` | Connecté, rôle `marchand` |
| Admin plateforme | `/admin/…` | Connecté, rôle `admin` |

Un compte marchand possède **une** boutique en V1. Le modèle garde `proprietaire_uid` sur la boutique (et non l'inverse) pour permettre plusieurs boutiques par compte plus tard.

### 6.2 Inscription d'une boutique

Formulaire unique : nom du commerçant, téléphone, email, mot de passe, **nom de la boutique**, **slug** (pré-rempli à partir du nom, modifiable, unique, `[a-z0-9-]`, 3–40 caractères, liste de mots réservés : `admin`, `api`, `dashboard`, `www`, `app`, etc.), ville.

À la création : boutique en statut `essai` avec **période d'essai de 14 jours** sur la formule Starter (*choix du concepteur à confirmer ; la durée est un réglage admin*). Le commerçant arrive sur son dashboard avec un guide « 1. Ajoutez votre logo, 2. Créez une catégorie, 3. Ajoutez un produit, 4. Partagez votre lien ».

### 6.3 Vitrine d'une boutique (`/b/<slug>`)

Pages : accueil boutique (bannière, catégories, produits mis en avant, nouveautés), liste produits (filtres catégorie, prix, recherche), fiche produit, panier, validation de commande, confirmation, suivi de commande.

- En-tête et pied de page **de la boutique** (nom, logo, téléphone, WhatsApp, adresse), réutilisant les composants Navbar/Footer actuels alimentés par les données boutique.
- Mention discrète « Propulsé par ConakryMarket » en pied de page (lien vers `/`). Option « retirer la mention » réservée aux formules supérieures.
- Panier **par boutique** (stocké localement, clé incluant le slug) : on ne peut pas mélanger deux boutiques.
- Bouton WhatsApp flottant vers le numéro de la boutique.

### 6.4 Commande et paiement

1. Le client remplit : nom, téléphone (format guinéen validé), quartier/ville, précisions, mode de paiement choisi parmi ceux activés par la boutique (`especes_livraison`, `orange_money`, `mtn_momo`).
2. Le serveur recalcule les prix depuis la base, vérifie et **décrémente le stock de façon atomique** (transaction PostgreSQL ; en cas d'échec, rien n'est décrémenté).
3. Numéro de commande lisible par boutique (ex. `CMD-0042`), plus un **jeton de suivi** aléatoire.
4. Page de confirmation : récapitulatif + instructions de paiement de la boutique (ex. « Envoyez 150 000 GNF par Orange Money au 62X XX XX XX en indiquant CMD-0042 ») + lien de suivi `/b/<slug>/suivi/<jeton>`.
5. Le commerçant change le statut depuis son dashboard : `nouvelle → confirmée → payée → livrée`, ou `annulée` (l'annulation **remet le stock**). Chaque changement est horodaté (historique visible). Règles : on avance uniquement vers l'avant mais on peut sauter des étapes (ex. `nouvelle → livrée` pour un paiement en espèces) ; `annulée` est possible depuis tout statut sauf `livrée` ; `livrée` et `annulée` sont définitifs.
   **Expiration automatique** (décision du concepteur, 2026-12-08) : une commande restée `nouvelle` plus de **72 h** après sa création passe automatiquement à `annulée` (stock remis, fiche client ajustée, historique `par = 'systeme'`), par une tâche planifiée horaire. *Choix de Claude : les boutiques suspendues ou bloquées ne sont pas concernées tant qu'elles le restent (le commerçant ne peut pas traiter ses commandes pendant la coupure).*
6. Un client « fiche » est créé/mis à jour par boutique à partir du téléphone (carnet clients du commerçant), sans mot de passe.

Avis : un client peut laisser un avis depuis son lien de suivi une fois la commande `livrée` (achat vérifié, un avis par article commandé). Le commerçant peut masquer un avis.

### 6.5 Abonnements et coupure d'accès

- **Formules** (table gérée par l’admin) : nom, prix mensuel, prix annuel, `max_produits` (null = illimité), options booléennes (`retirer_mention`, `domaine_perso` pour plus tard), actif/inactif. Données initiales : Starter et Pro (prix à saisir par l'admin ; valeurs par défaut 50 000 GNF/mois et 500 000 GNF/an pour Starter).
- **Paiement d'abonnement** : le commerçant choisit formule + durée, paie par Orange Money au numéro de la plateforme, saisit la référence → demande `en_attente`. **L'activation n'est plus instantanée** : l'admin valide (ou refuse) depuis `/admin/abonnements`. *(Le code actuel active immédiatement : à corriger.)*
- **Cycle de vie de la boutique** (statut calculé et stocké sur la boutique) :

| Statut | Quand | Vitrine | Dashboard marchand |
|---|---|---|---|
| `essai` | Période d'essai en cours | Ouverte | Complet |
| `active` | Abonnement payé, > 7 j avant échéance | Ouverte | Complet |
| `alerte` | ≤ 7 j avant échéance | Ouverte | Complet + bandeau « renouvelez » |
| `suspendue` | Échéance dépassée sans paiement validé | « Boutique temporairement indisponible », aucune commande possible | **Verrouillé totalement**, y compris le traitement des commandes déjà passées : seule la page « Payer mon abonnement » est accessible |
| `bloquee` | Blocage manuel par l'admin (seule action de coupure manuelle ; stockée comme drapeau `bloquee_par_admin` que le cron ne recalcule pas) | Indisponible | Verrouillé (message « contactez le support ») |

- Pendant la suspension, le **lien de suivi du client reste consultable en lecture seule** (statut de sa commande + coordonnées de la boutique). Aucune autre action n'est possible.
- **Renouvellement** : la nouvelle période commence à `max(date_fin actuelle, date de validation)` (les jours restants ne sont pas perdus). Pour une boutique suspendue, elle commence à la date de validation.
- **Changement de formule** : prend effet à la validation par l'admin, nouvelle période à partir de cette date, sans prorata. Tant que la demande est `en_attente`, les limites de la formule actuelle s'appliquent.

- Coupure **immédiate** à l'échéance (pas de délai de grâce supplémentaire ; l'alerte de 7 jours en tient lieu).
- Dès validation d'un paiement par l'admin : réouverture automatique, **aucune donnée perdue**.
- Le verrouillage est appliqué **côté serveur** (pas seulement par redirection front) : toute route marchand hors `abonnement` répond 403 `BOUTIQUE_SUSPENDUE`, toute route vitrine répond un état « indisponible ».
- **Limites de formule** : à la création d'un produit, refus 403 `LIMITE_FORMULE` si `max_produits` atteint, avec invitation à passer à la formule supérieure. Lors d'un passage à une formule inférieure, les produits existants au-delà de la limite restent mais sont masqués de la vitrine (les plus anciens restent visibles) — *choix du concepteur*.
- Une tâche planifiée (toutes les heures) recalcule les statuts. Le statut est aussi revérifié à la volée sur chaque requête marchand/vitrine pour ne pas dépendre uniquement du cron.

### 6.5 bis Notifications (email uniquement)

Décision du concepteur : **email seulement** en V1 (pas de SMS ni WhatsApp automatiques). Fournisseur : **Brevo** (offre gratuite au départ), derrière un module `notifications` à adaptateur unique pour pouvoir changer de fournisseur ou ajouter un canal plus tard sans toucher au reste.

- **Événements** :
  - `commande.creee` → marchand ; → client **si** il a saisi un email (champ facultatif au checkout), avec le lien de suivi ;
  - `commande.statut_change` → client s'il a un email ;
  - `abonnement.alerte` / `abonnement.suspendu` / `abonnement.valide` / `abonnement.refuse` → marchand ;
  - `abonnement.paiement_soumis` → admin ;
  - `auth.mot_de_passe_oublie` → marchand (lien de réinitialisation à usage unique, valable 1 h) ; idem pour l'admin.
- **Envoi asynchrone** : chaque email est d'abord inséré dans la table `notifications` (file d'attente en base), puis envoyé par un worker avec 3 nouvelles tentatives et un journal (statut, erreur). Une panne du fournisseur ne bloque jamais une commande.
- Badge « nouvelles commandes » dans le dashboard marchand dans tous les cas.
- Le bouton WhatsApp de la vitrine reste (simple lien `wa.me` vers le numéro du commerçant, gratuit, aucune API).
- Sans clé Brevo configurée, l'adaptateur écrit les emails dans les logs (mode développement).

### 6.6 Dashboard marchand (`/dashboard`)

Reprend les pages vendeur existantes, restreintes à la boutique : tableau de bord (graphiques existants filtrés boutique), produits, **catégories**, commandes (avec changement de statut), clients, avis, **réglages boutique** (nom, slug — modifiable avec avertissement que l'ancien lien cesse de fonctionner —, logo, bannière, couleur principale, description, téléphone, WhatsApp, adresse, moyens de paiement et numéros), abonnement, profil. Bouton « Copier / partager mon lien » bien visible.

### 6.7 Admin plateforme (`/admin`)

Reprend le dashboard admin actuel (animations conservées), réorienté plateforme : statistiques (boutiques par statut, revenus d'abonnements par mois, inscriptions, boutiques bientôt expirées), liste des boutiques (voir, bloquer, débloquer, ouvrir la vitrine), validation des paiements d'abonnement, gestion des formules et réglages (durée d'essai, numéro Orange Money de la plateforme, seuil d'alerte). L'admin **ne modifie pas** le contenu des boutiques (lecture seule + actions de statut).

### 6.8 Page d'accueil publique (`/`)

Même structure visuelle et mêmes composants/animations que `Home.jsx` actuel ; seul le contenu change :

| Section actuelle | Nouveau contenu |
|---|---|
| Hero | « Créez votre boutique en ligne en 5 minutes » + CTA « Créer ma boutique » |
| Offres spéciales | Avantages (lien à partager, commandes WhatsApp, Orange Money, sans compte client) |
| (section 217) | Comment ça marche en 3 étapes |
| Nos catégories | Types de commerces servis (mode, électronique, alimentation, agricole…) |
| Produits tendances | Boutiques vitrines (exemples sélectionnés par l'admin, avec lien) |
| En chiffres | Chiffres réels de la plateforme (boutiques actives, produits, commandes) |
| + | Tarifs (formules lues depuis l'API) et FAQ |

## 7. Conception technique

### 7.1 Principe d'isolation

Double verrou : dans le code **et** dans la base PostgreSQL.

- Table `boutiques`. **Chaque table métier** (`produits`, `categories`, `commandes`, `commande_articles`, `commande_historique`, `clients_boutique`, `avis`) porte une colonne `boutique_id` (UUID, `NOT NULL`, clé étrangère, indexée).
- **Row-Level Security (RLS) PostgreSQL** activée sur ces tables. Politique : `boutique_id = current_setting('app.boutique_id', true)::uuid`. Elle s'applique au rôle `app_user` (`NOLOGIN`, `NOBYPASSRLS`, non propriétaire des tables), créé par migration et accordé au rôle de connexion.
- **Contexte boutique par requête** : un helper `withBoutique(boutiqueId, fn)` ouvre une transaction Prisma, exécute `SELECT set_config('app.boutique_id', $1, true)` puis `SET LOCAL ROLE app_user` (les deux à portée transaction, compatibles avec le pooler Supabase en mode transaction), puis exécute `fn(tx)`. Toutes les requêtes marchand et vitrine passent par ce helper ; sans contexte, la politique ne renvoie **aucune ligne** et refuse toute écriture. Un oubli de filtre ne fuit donc pas. *(Une seule URL de connexion : plus simple à configurer sur Supabase que deux rôles de connexion.)*
- **Accès plateforme (admin, cron, inscription, résolution de la boutique)** : le client Prisma utilisé hors `withBoutique` (`prismaAdmin`, rôle propriétaire, non soumis à la RLS), importable **uniquement** depuis les modules `admin`, `auth`, `public`, `jobs`, les middlewares de résolution/garde de boutique, le seed et les scripts. Règle vérifiée par un test automatique sur les imports.
- Les filtres `boutique_id` restent aussi écrits explicitement dans les requêtes (lisibilité et performance des index), la RLS étant le filet de sécurité.
- La boutique courante est résolue **une seule fois** par middleware :
  - vitrine : `resolveBoutiqueFromSlug` (`/api/vitrine/:slug/...`) — fonction isolée pour pouvoir ajouter plus tard la résolution par sous-domaine / domaine perso ;
  - marchand : `resolveBoutiqueFromUser` (boutique dont l'utilisateur connecté est propriétaire).
  Le middleware place `req.boutique` ; les contrôleurs n'acceptent **jamais** un `boutique_id` venant du corps de requête.
- Les identifiants produits/commandes dans les URL sont toujours combinés avec `req.boutique.id` dans les requêtes (`where: { id, boutique_id }`).

### 7.2 Modèle de données (PostgreSQL, schéma Prisma)

Clés primaires UUID. Montants en GNF stockés en `BIGINT` (entiers, pas de décimales). Dates en `timestamptz`. Énumérations PostgreSQL pour les statuts.

- `utilisateurs` : id, nom, email (unique, minuscules), telephone, mot_de_passe_hash (bcrypt), role `marchand | admin`, photo_url (Cloudinary), reset_token_hash, reset_token_expire, timestamps.
- `boutiques` : id, slug (unique), nom, proprietaire_id → utilisateurs, logo_url, banniere_url, couleur_principale, description, telephone, whatsapp, adresse, ville, statut (`essai|active|alerte|suspendue`), bloquee_par_admin (bool), formule_id → formules, date_fin_essai, date_fin_abonnement, prochain_numero_commande (int, compteur), timestamps.
- `moyens_paiement` : id, boutique_id, type (`especes_livraison|orange_money|mtn_momo`), numero, actif. (RLS)
- `formules` : id, nom, prix_mensuel, prix_annuel, max_produits (null = illimité), retirer_mention (bool), domaine_perso (bool), actif, ordre.
- `abonnements` : id, boutique_id, formule_id, duree (`mensuel|annuel`), montant, statut (`en_attente|valide|refuse`), mode_paiement, reference, date_debut, date_fin, valide_par → utilisateurs, note, timestamps.
- `categories` : id, boutique_id, nom, slug, ordre, image_url. Unique `(boutique_id, slug)`. (RLS)
- `produits` : id, boutique_id, categorie_id, nom, slug, prix, prix_barre, stock (`CHECK stock >= 0`), images (`text[]`), description, **caracteristiques** (`jsonb`, tableau `[{nom, valeur}]`, remplace les champs fixes RAM/taille/etc.), actif, mis_en_avant, note_moyenne, timestamps. Unique `(boutique_id, slug)`. V1 sans variantes. (RLS)
- `clients_boutique` : id, boutique_id, nom, telephone, email (facultatif), adresse, nb_commandes, total_achats. Unique `(boutique_id, telephone)`. (RLS)
- `commandes` : id, boutique_id, numero (int), jeton_suivi (unique, ≥ 128 bits aléatoires), client_id, snapshot client (nom, telephone, email, ville, quartier, details), montant_total, mode_paiement, statut (`nouvelle|confirmee|payee|livree|annulee`), timestamps. Unique `(boutique_id, numero)`. (RLS)
- `commande_articles` : id, boutique_id, commande_id, produit_id, nom, prix_unitaire, quantite, sous_total. (RLS)
- `commande_historique` : id, boutique_id, commande_id, statut, date, par (utilisateur ou `client`). (RLS)
- `avis` : id, boutique_id, produit_id, commande_id, nom_client, note (1–5), commentaire, masque. Unique `(commande_id, produit_id)`. (RLS)
- `notifications` : id, type, destinataire, sujet, contenu, statut (`en_attente|envoye|echec`), tentatives, erreur, timestamps. (Accès plateforme uniquement.)
- `reglages_plateforme` : clé/valeur (durée d'essai, numéro Orange Money plateforme, seuil d'alerte en jours, boutiques mises en avant sur la page d'accueil).

**Stock atomique** : à la création d'une commande, dans la transaction : `UPDATE produits SET stock = stock - $q WHERE id = $id AND boutique_id = $b AND stock >= $q` ; si une ligne n'est pas mise à jour → rupture, rollback complet. Numéro de commande : `UPDATE boutiques SET prochain_numero_commande = prochain_numero_commande + 1 ... RETURNING` dans la même transaction.

Index : tous les index composites commencent par `boutique_id`. Migrations gérées par **Prisma Migrate** ; les politiques RLS et le rôle `app_user` sont écrits en SQL dans les fichiers de migration.

### 7.3 API (préfixes)

- `/api/auth` — inscription marchand + création boutique (transaction), connexion, profil.
- `/api/vitrine/:slug` — public : infos boutique, catégories, produits, produit, création commande, suivi par jeton, avis.
- `/api/marchand` — protégé (`marchand` + boutique résolue + garde d'abonnement) : boutique/réglages, catégories, produits, images, commandes, clients, avis, statistiques, abonnement (toujours accessible même suspendu).
- `/api/admin` — protégé (`admin`) : boutiques, abonnements, formules, réglages, statistiques.
- `/api/public` — formules (tarifs), chiffres plateforme, boutiques vitrines (page d'accueil).
- Les routes actuelles `/api/produits`, `/api/commandes`, `/api/dashboard`, `/api/avis`, `/api/abonnements` sont **remplacées** (pas de double maintenance). Les routes `/api/dashboard/*` actuelles exposent des données de tous les vendeurs : elles disparaissent.

### 7.4 Organisation du code backend

Passage d'une organisation par type de fichier à une organisation **par module** :

```
src/
  modules/{auth,boutiques,vitrine,produits,categories,commandes,clients,avis,abonnements,formules,notifications,admin,public,stats}/
    *.routes.js  *.controller.js  *.service.js  *.validation.js
  core/  (prisma clients app/admin, withBoutique, errors, logger, config validée au démarrage)
  middlewares/  (auth, resolveBoutique, gardeAbonnement, limiteFormule, rateLimit, upload)
  jobs/  (statutsAbonnements, envoiNotifications)
prisma/
  schema.prisma
  migrations/  (dont SQL des politiques RLS et des rôles)
  seed.js
```
Mongoose, `mongoose` et les anciens dossiers `models/`, `controllers/`, `routes/` sont supprimés. Le backend reste en JavaScript (Prisma fonctionne en JS).

Logique métier dans les services (testables sans HTTP), contrôleurs minces.

### 7.5 Sécurité et robustesse

- `helmet`, CORS restreint aux origines configurées, `express-rate-limit` (fort sur connexion/inscription/création de commande), limite de taille JSON.
- Validation de toutes les entrées (`express-validator` déjà présent, ou `zod`) ; refus des champs non attendus.
- `protect` vérifie que l'utilisateur existe toujours ; JWT avec expiration ; secret obligatoire au démarrage (le serveur refuse de démarrer si une variable d'environnement requise manque).
- Jeton de suivi de commande non devinable (≥ 128 bits aléatoires).
- Images : **toutes** sur Cloudinary (fin du stockage disque local, perdu à chaque redéploiement sur Render), dossier par boutique, types et tailles contrôlés.
- Logs structurés ; gestion d'erreurs centralisée sans fuite de stack en production.
- `.env` retiré du suivi git côté frontend ; fichiers `.env.example` documentés.

### 7.6 Frontend

- Une seule app React/Vite, trois espaces : layout plateforme (`/`, inscription, connexion), layout vitrine (`/b/:slug/*`, thème boutique via variable CSS `--couleur-boutique`), layout dashboard (`/dashboard/*`), layout admin (`/admin/*`).
- Réutilisation des composants et du style existants (Tailwind, thème orange/vert, framer-motion, Chart.js). Aucune refonte visuelle.
- Le store Redux : `auth` (marchand/admin), `cart` indexé par slug de boutique.
- **Aperçu des liens (Open Graph)** : le backend sert, pour `GET /b/:slug*`, le `index.html` construit du frontend en y injectant `<title>`, `og:title`, `og:description`, `og:image` (logo/bannière) de la boutique. Conséquence de déploiement : le frontend buildé est servi par le backend (ou un proxy équivalent) au moins pour `/b/*`. *Choix d'hébergement laissé au builder, contrainte : le lien partagé affiche le nom et le logo de la boutique sur WhatsApp.*

### 7.7 Tâches planifiées

Le recalcul horaire des statuts d'abonnement et le worker d'envoi d'emails sortent de `server.js` vers `jobs/`, idempotents, sûrs si plusieurs instances tournent (verrou consultatif PostgreSQL `pg_try_advisory_lock`). Les gardes à la volée (§6.5) assurent l'exactitude même si le cron ne tourne pas.

### 7.8 Données existantes

La base MongoDB actuelle ne contient **que des données de démonstration** (confirmé par le concepteur). **Aucune migration de données** : on repart d'une base PostgreSQL vide ; l'ancienne base MongoDB est abandonnée.
- `prisma/seed.js` génère : 1 admin, les formules Starter et Pro, les réglages plateforme, 3 boutiques de démonstration (mode, électronique, alimentation) avec catégories, produits (URL d'images Cloudinary existantes réutilisées), commandes à différents statuts, clients et avis.
- `scripts/createAdmin.js` est conservé et réécrit avec Prisma.

### 7.10 Base de données et hébergement

Décision du concepteur : **Supabase (PostgreSQL)**, utilisé comme **base PostgreSQL gérée** — le backend Express reste le seul point d'accès (approche A). Non utilisés : Supabase Auth, Supabase Storage, Edge Functions, client `supabase-js` côté frontend, API REST automatique (PostgREST) — l'accès anonyme au schéma `public` via l'API Supabase est **désactivé** (révocation des droits des rôles `anon` et `authenticated`), pour que la seule porte d'entrée soit Express.

| Option | Verdict |
|---|---|
| **Supabase + Express + Prisma — retenu** | Isolation garantie par la base (RLS), sauvegardes gérées, pas de dépendance forte (n'importe quel PostgreSQL peut remplacer Supabase) |
| Tout Supabase (Auth, Storage, Edge Functions) | Écarté : réécriture quasi totale, logique éparpillée, dépendance forte |
| MongoDB Atlas | Écarté par le concepteur au profit de PostgreSQL |

- ORM : **Prisma** (schéma, migrations, client). Connexion applicative via le pooler Supabase (mode transaction, `?pgbouncer=true`) ; migrations via la connexion directe (`DIRECT_URL`).
- Offres : **Free** (500 Mo, projet mis en pause après 1 semaine d'inactivité) pour le développement et les démos ; **Pro (~25 $/mois)** au lancement commercial (sauvegardes quotidiennes, pas de mise en pause).
- Région : Europe (Paris `eu-west-3` ou Francfort), identique à la région du service Render.
- Images : restent sur Cloudinary, la base reste petite.

### 7.9 Tests

- Outils : Jest (ou Vitest) + Supertest + **PostgreSQL de test** (conteneur Docker `postgres:16` en local et service `postgres` dans GitHub Actions), migrations Prisma appliquées avant les tests, base remise à zéro entre les suites. Les tests utilisent les **mêmes rôles et politiques RLS** qu'en production.
- **Tests d'isolation obligatoires** : pour chaque route marchand et vitrine, une boutique A ne peut ni lire ni modifier les données de B (produit, catégorie, commande, client, avis, stats).
- Tests RLS directs : avec le rôle applicatif, une requête sans `app.boutique_id` ne renvoie aucune ligne et ne peut rien écrire ; avec le contexte de A, aucune ligne de B n'est visible.
- Tests : création de commande (prix recalculés, stock atomique, rupture), annulation (stock rendu), cycle de vie abonnement (essai → alerte → suspendue → réactivée), limites de formule, verrouillage serveur d'une boutique suspendue, unicité/validation du slug.
- CI GitHub Actions : installation + tests backend + build frontend à chaque push.

## 8. Contraintes

- Stack : Node.js/Express (conservé), **PostgreSQL sur Supabase + Prisma** (remplace MongoDB/Mongoose), React 18/Vite, Tailwind, Redux Toolkit, Cloudinary, Brevo (email). Déploiement : Render.
- Design visuel actuel inchangé.
- Langue de l'interface : français. Monnaie : GNF.
- Contexte : clients surtout sur mobile, connexion parfois lente → pages vitrine légères, images optimisées via Cloudinary.

## 9. Laissé au builder

- Choix précis des bibliothèques de validation et de test.
- Découpage en lots de livraison (recommandé : 1. socle multi-boutiques + isolation + tests ; 2. vitrine + commande ; 3. dashboard marchand ; 4. abonnements/formules/coupure ; 5. admin ; 6. notifications ; 7. page d’accueil ; 8. seed de démo + déploiement).
- Hébergement exact du frontend vs injection Open Graph, dans la contrainte du §7.6.
- Détails d'UI des nouvelles pages, en réutilisant les composants existants.

## 10. Choix faits par Claude (à vérifier par le concepteur)

- Lien `/b/<slug>` (le préfixe `b` évite les conflits avec `/admin`, `/dashboard`).
- Essai gratuit de 14 jours sur Starter à l'inscription.
- Un compte = une boutique en V1.
- Plus aucun compte client ; avis via lien de suivi après livraison.
- Coupure immédiate à l'échéance, l'alerte de 7 jours servant de préavis.
- Mention « Propulsé par ConakryMarket » sur les vitrines, retirable en formule supérieure.
- Rétrogradation de formule : produits au-delà de la limite masqués, pas supprimés.
- L'admin ne modifie pas le contenu des boutiques.
- Renouvellement sans perte des jours restants ; changement de formule sans prorata.
- Seule coupure manuelle admin : « bloquer » (pas de « suspendre » manuel distinct).
- Statuts de commande : sauts d'étapes autorisés, annulation possible jusqu'à « livrée ».
- Lien de suivi client consultable en lecture seule même boutique suspendue.
- Email : Brevo ; email client facultatif au checkout.
- ORM Prisma ; isolation par RLS + contexte `app.boutique_id` par transaction ; API Supabase directe désactivée.

## 11. Décisions du concepteur

- Boutiques totalement séparées, pas de catalogue global ; page d'accueil = vente de la plateforme, contenu amélioré sans toucher au design.
- Paiement des ventes hors plateforme (espèces / Orange Money au commerçant).
- Plusieurs formules d'abonnement.
- Abonnement impayé = accès coupé, y compris le traitement des commandes en cours ; tout reprend au réabonnement.
- Approche 1 : faire évoluer l'existant.
- Données actuelles = démo uniquement.
- Notifications par email uniquement.
- Base de données : Supabase (PostgreSQL), en gardant Express comme backend (approche A).
- Commandes `nouvelle` jamais confirmées : annulées automatiquement après 72 h (stock remis) — 2026-12-08.
