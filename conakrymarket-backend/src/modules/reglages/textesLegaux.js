// Textes légaux par défaut de la plateforme : un modèle de départ, modifiable par l'admin
// (Réglages → Pages légales). Format simple : paragraphes séparés par une ligne vide,
// une ligne commençant par « ## » est un intertitre, une ligne commençant par « - » un élément de liste.

const CONDITIONS = `## Objet
ConakryMarket est une plateforme qui permet aux commerçants de créer leur boutique en ligne, d'y présenter leurs produits et de recevoir les commandes de leurs clients. Les présentes conditions générales encadrent l'utilisation de la plateforme par les commerçants (les « vendeurs ») et par leurs clients (les « acheteurs »).

## Rôle de ConakryMarket
ConakryMarket fournit l'outil technique : la boutique en ligne, le catalogue, la prise de commande et son suivi. ConakryMarket n'est pas le vendeur des produits proposés dans les boutiques.
- Chaque vendeur est seul responsable de ses produits, de ses prix, de ses stocks, de ses descriptions et de la livraison.
- Le contrat de vente est conclu directement entre l'acheteur et le vendeur.

## Paiement
Les paiements ne passent pas par ConakryMarket. L'acheteur règle le vendeur directement, en espèces à la livraison ou par Orange Money, selon les moyens proposés par la boutique. Toute question sur un paiement, un remboursement ou un échange se règle avec le vendeur.

## Compte vendeur
- Le vendeur fournit des informations exactes lors de l'inscription et les tient à jour.
- Il garde son mot de passe confidentiel et reste responsable de l'activité de son compte.
- Il s'engage à ne vendre que des produits autorisés par la loi et à respecter les droits des tiers (marques, images, textes).

## Abonnement
Une période d'essai gratuite est offerte à l'inscription. Ensuite, la boutique reste en ligne avec un abonnement à l'une des formules affichées sur la page Tarifs. Sans abonnement à jour, la boutique est suspendue : elle n'est plus visible des acheteurs, mais ses données sont conservées.

## Suspension et blocage
ConakryMarket peut bloquer une boutique en cas de contenu illicite, de fraude, de plaintes répétées ou de non-respect des présentes conditions.

## Responsabilité
ConakryMarket met tout en œuvre pour que la plateforme reste disponible, sans pouvoir garantir une disponibilité permanente. ConakryMarket n'est pas responsable des litiges entre acheteurs et vendeurs, ni de la qualité ou de la livraison des produits.

## Modification des conditions
Ces conditions peuvent évoluer. La version en vigueur est celle publiée sur cette page.

## Contact
Pour toute question, écrivez-nous à l'adresse indiquée dans le pied de page du site.`;

const CONFIDENTIALITE = `## Qui sommes-nous
ConakryMarket est une plateforme de boutiques en ligne pour les commerçants. Cette page explique quelles données personnelles sont collectées, pourquoi, et comment vous pouvez agir sur elles.

## Données des vendeurs
Lors de la création d'une boutique, nous collectons le nom, l'adresse email, le numéro de téléphone et le mot de passe (enregistré sous une forme chiffrée que personne ne peut relire), ainsi que les informations de la boutique : nom, logo, photos, produits, coordonnées et réseaux sociaux.

## Données des acheteurs
Lors d'une commande, nous collectons le nom, le numéro de téléphone, l'adresse de livraison et le contenu de la commande. Ces informations sont transmises au vendeur concerné, uniquement pour traiter et livrer la commande. Aucun compte n'est demandé à l'acheteur.

## Ce que nous ne collectons pas
Aucune donnée bancaire et aucun code Orange Money ne passent par ConakryMarket : le paiement se fait directement entre l'acheteur et le vendeur.

## Pourquoi nous utilisons ces données
- Faire fonctionner les boutiques et les commandes.
- Permettre au vendeur de contacter l'acheteur et de suivre ses commandes.
- Gérer les abonnements des vendeurs et leur envoyer les emails utiles (bienvenue, nouvelles commandes, suivi des abonnements, mot de passe).
- Assurer la sécurité de la plateforme et prévenir les abus.

## Partage
Les données ne sont jamais vendues. Elles sont partagées uniquement avec le vendeur concerné par une commande, et avec nos prestataires techniques (hébergement du site et de la base de données, stockage des images, envoi des emails), qui les traitent pour notre compte.

## Durée de conservation
Les données sont conservées tant que le compte ou la boutique existe, puis supprimées ou anonymisées, sauf obligation légale de les garder plus longtemps.

## Vos droits
Vous pouvez demander à consulter, corriger ou supprimer vos données. Écrivez-nous à l'adresse indiquée dans le pied de page du site ; nous répondons dans les meilleurs délais.

## Cookies
Le site n'utilise pas de cookies publicitaires. Le navigateur garde seulement ce qui est nécessaire au fonctionnement : votre connexion, votre panier et la dernière boutique visitée.

## Modification
Cette politique peut évoluer. La version en vigueur est celle publiée sur cette page.`;

module.exports = { CONDITIONS, CONFIDENTIALITE };
