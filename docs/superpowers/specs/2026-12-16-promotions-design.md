# Promotions — conception

Date : 2026-12-16. Statut : décisions de l'utilisateur intégrées, en attente d'approbation finale.

## Intention

Deux promos distinctes :

1. **Promo de la plateforme (admin) sur les abonnements.** L'admin baisse temporairement le prix d'une formule
   (ex. « -30 % sur Pro jusqu'au 31 décembre ») pour attirer des vendeurs.
2. **Promo du vendeur sur ses produits.** Le vendeur lance une réduction temporaire (toute la boutique, une
   catégorie ou quelques produits) pour attirer ses clients. Elle est mise en avant sur l'accueil de sa
   vitrine avec une animation soignée, et **le prix baisse vraiment** dans le panier et la commande
   (choix de l'utilisateur : « Oui, prix réduit »).

## Objectifs

- Un vendeur crée une promo en moins d'une minute depuis son tableau de bord.
- Le client voit la promo dès l'accueil (bandeau animé + compte à rebours) et sur chaque produit concerné
  (ancien prix barré, badge « -20 % »), et paie le prix réduit.
- Le prix réduit est toujours recalculé par le serveur (impossible à truquer depuis le navigateur).
- Les promos démarrent et s'arrêtent seules aux dates choisies, sans tâche planifiée.

## Non-objectifs

- Codes promo à saisir, promos cumulables, « 2 achetés = 1 offert », montants fixes (-10 000 GNF).
- Frais de livraison (le site n'en a pas).
- Promo admin sur autre chose que le prix des formules (ex. prolongation gratuite).
- Statistiques de performance des promos.

## Anti-objectifs (échec même si ça « marche »)

- Un client paie un prix différent de celui affiché au moment de commander, sans en être prévenu.
- Une promo terminée continue de s'appliquer (ou une promo future s'applique déjà).
- Le vendeur ne peut pas retrouver, sur une commande passée, quel prix normal et quelle réduction ont été
  appliqués.
- Le bandeau gêne la lecture de la vitrine sur téléphone ou bouge pour les personnes qui ont demandé moins
  d'animations (prefers-reduced-motion).

## Contraintes du projet

- Backend Express + Prisma 6 + PostgreSQL (Supabase en production, RLS active sur toutes les tables du
  schéma public : toute nouvelle table lue/écrite par `app_user` a besoin d'une politique, cf. migration
  `20261216120000_rls_tables_partagees`).
- Données d'une boutique accessibles via `withBoutique` (rôle `app_user`, isolation `tenant_isolation`).
- Montants en `BigInt` (GNF, pas de centimes). Dates en `timestamptz`.
- Frontend React 18 / Vite / Tailwind ; textes en français ; framer-motion déjà présent mais réservé aux
  pages plateforme (chunk séparé) : la vitrine utilise des transitions CSS.
- Migrations appliquées automatiquement au build Render (`prisma migrate deploy`).

## Approches envisagées

- **A. Table `promotions` + calcul du prix effectif à la lecture (retenue).** Les prix des produits ne
  changent jamais ; le serveur calcule « prix effectif = prix − réduction » si une promo active couvre le
  produit, à l'affichage comme à la commande. Démarrage/arrêt automatiques (comparaison avec `now()`),
  aucune donnée à restaurer.
- B. Réécrire temporairement `produits.prix` (et `prix_barre`) au début de la promo puis les restaurer :
  rejetée (tâche planifiée nécessaire, risque de prix jamais restaurés, conflit avec les modifications du
  vendeur pendant la promo).
- C. Codes promo saisis par le client : rejetée (l'utilisateur veut une promo visible et automatique).

Choix fait par moi (l'utilisateur m'a laissé le « comment »).

## Conception

### Règles de prix communes

- Réduction en **pourcentage entier de 5 à 90**.
- Prix réduit = `prix × (100 − %) / 100`, **arrondi au multiple inférieur de 500 GNF** si le prix normal
  est d'au moins 10 000 GNF, **de 50 GNF** sinon (prix ronds pour le paiement en espèces, arrondi en faveur
  de l'acheteur, sans fausser la réduction sur les petits prix). *(mon choix)*
- Une promo est **active** si `actif = true` et `debut <= now() < fin`.

### 1. Promo du vendeur

**Données** — nouvelle table `promotions` (tenant, RLS `tenant_isolation`, GRANT complet à `app_user`) :
`id, boutique_id, titre (2–60 car.), pourcentage, portee ('boutique' | 'categorie' | 'produits'),
categorie_id (nullable, requis si portee = categorie), debut, fin (fin > debut, durée max 90 jours),
actif (bool, permet d'arrêter avant la fin), cree_le, modifie_le`.
Table de liaison `promotion_produits (promotion_id, produit_id, boutique_id)` pour la portée « produits »
(1 à 50 produits).

**Une seule promo active ou programmée à la fois par boutique** (vérifié par le serveur : chevauchement de
dates refusé avec un message clair). *(mon choix : plus simple pour le vendeur et le client, pas de règle
de cumul)*

**Prix barré existant (`prix_barre`)** : la promo est indépendante du prix barré (décision de
l'utilisateur : « le prix barré n'a rien à voir avec ça »). La réduction s'applique toujours au **prix
actuel** (`prix`) ; pendant la promo, l'ancien prix affiché barré est ce prix actuel et `prix_barre` est
masqué. Hors promo, `prix_barre` reste affiché comme aujourd'hui.

**Tableau de bord vendeur** — nouvel onglet « Promotions » :
- liste : promo en cours / programmée / terminées (les 10 dernières) ;
- formulaire : titre, pourcentage (curseur + champ), portée (toute la boutique / une catégorie / choisir des
  produits), date et heure de début (par défaut : maintenant) et de fin ;
- aperçu du bandeau tel qu'il apparaîtra ;
- bouton « Arrêter la promo » (passe `actif` à false) ; une promo terminée ne se modifie plus, une promo
  programmée se modifie ou se supprime.

**Vitrine** :
- API vitrine : `GET /:slug` renvoie la promo active (titre, %, fin, portée) ; chaque produit renvoyé par les
  routes catalogue porte `prix_effectif` et `reduction` (pourcentage ou null), calculés côté serveur.
- **Bandeau d'accueil** sous la grande photo : titre, « -20 % », portée en clair (« sur toute la boutique » /
  « sur les Femmes »), compte à rebours (« Plus que 3 j 4 h », mis à jour chaque minute), bouton
  « Voir les produits en promo » (liste filtrée). Entrée animée (glissement + léger effet de brillance une
  fois), couleur de la boutique ; aucune animation si prefers-reduced-motion. Disparaît dès la fin.
- **Cartes et fiche produit** : badge « -20 % », prix réduit en grand, prix normal barré.
- **Panier** : enregistre le prix effectif au moment de l'ajout ; si ce prix n'est plus le bon au moment de
  commander, la réponse `PRIX_MODIFIE` met à jour les prix du panier (voir Commande).
- Filtre catalogue `?promo=1` pour « Voir les produits en promo ».

**Commande** :
- Le serveur recalcule le prix effectif de chaque article au moment de la commande (dans la transaction
  existante) et l'utilise pour `prix_unitaire` et le total.
- `commande_articles` reçoit `prix_normal` (nullable) ; `commandes` reçoit `promotion_titre` et
  `promotion_pourcentage` (nullables) : instantané lisible par le vendeur même si la promo est supprimée.
- Si la promo a commencé ou fini entre l'affichage et la commande et que le total change, la commande est
  refusée avec un code `PRIX_MODIFIE` et le nouveau total ; la page de commande l'affiche (« Le prix a changé
  : la promo est terminée. Nouveau total : … ») et le client confirme à nouveau. Le frontend envoie pour cela
  le total qu'il a affiché.
- Détail de commande (vendeur) et page de suivi (client) : prix normal barré + prix payé, nom de la promo.

### 2. Promo de la plateforme sur les abonnements

**Données** — colonnes ajoutées à `formules` : `promo_pourcentage` (5–90, nullable), `promo_debut`,
`promo_fin` (nullables, fin > debut), `promo_libelle` (≤ 40 car., ex. « Offre de lancement »).
*(mon choix : une promo par formule suffit ; pas d'historique)*

**Admin** — dans la gestion des formules : section « Promotion » par formule (pourcentage, libellé, début,
fin, bouton « Retirer la promo »).

**Affichage** — page des tarifs publique et page « Abonnement » du vendeur : prix normal barré, prix réduit,
badge avec le libellé et la date de fin. Même arrondi (500 GNF inférieur), appliqué au prix mensuel et annuel.

**Bénéficiaires** — tous les vendeurs, nouveaux et anciens (nouvel abonnement, renouvellement, changement
de formule), sans distinction (décision de l'utilisateur). Après la date de fin, le prix redevient normal.

**Montant** — à la création d'une demande d'abonnement, le serveur calcule le montant avec la promo active
à cet instant ; il est figé dans `abonnements.montant` (une demande en attente garde son prix même si la promo
finit avant validation). Les abonnements déjà créés ne changent pas.

## Précisions (relecture du constructeur — mes choix)

- **Arrondi** : par unité ; `sous_total = prix_effectif × quantité`. Si l'arrondi donne un prix ≥ au prix
  normal ou < 50 GNF, la promo ne s'applique pas à ce produit.
- **Contrôle du total** : le frontend envoie obligatoirement `total_attendu` (le total affiché). Le serveur
  calcule les prix effectifs dans la transaction existante ; si son total diffère, il lève `PRIX_MODIFIE`
  (409, avec le nouveau total et les prix par article) et la transaction est annulée (stock et numéro
  compris). Le client voit le nouveau total et renvoie la commande avec ce `total_attendu`.
- **Chevauchement** : seules les promos `actif = true` comptent ; une promo arrêtée libère sa période. La
  modification d'une promo programmée vérifie le chevauchement en s'excluant elle-même.
- **Catégorie supprimée** pendant une promo « catégorie » : `categorie_id` passe à null (ON DELETE SET NULL)
  et la promo est considérée comme terminée (ne couvre plus rien, n'est plus affichée).
- **Produits supprimés** (portée « produits ») : les liaisons sont supprimées en cascade ; une promo sans
  produit restant est considérée comme terminée.
- **Formules** : les routes publique et vendeur gardent `prix_mensuel` / `prix_annuel` au prix normal et
  ajoutent `promo` (pourcentage, libellé, fin) et `prix_mensuel_promo` / `prix_annuel_promo` quand une promo
  est active. Le montant d'un abonnement reste non modifiable par l'admin à la validation (comme aujourd'hui).
- **Emails** de commande : ils affichent le prix payé (réduit), sans mention supplémentaire.
- **Fuseau horaire** : Conakry est en UTC+0 sans heure d'été ; les champs date/heure du navigateur sont
  convertis en `timestamptz`.

## Laissé au constructeur

- Découpage des composants, nom exact des routes admin/marchand (en suivant les conventions existantes).
- Détail visuel de l'animation du bandeau dans la limite ci-dessus.
- Index SQL utiles (ex. `promotions(boutique_id, debut, fin)`).
- Messages d'erreur exacts, dans le ton existant.
