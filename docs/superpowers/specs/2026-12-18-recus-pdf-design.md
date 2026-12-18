# Reçus PDF des commandes — design

## Intention

Le vendeur envoie à son client, sur WhatsApp, un reçu PDF de la commande : une preuve d'achat propre, aux couleurs
de la boutique. Seul le vendeur produit et envoie le reçu ; l'acheteur le reçoit comme un fichier.

## Règles (décidées avec le propriétaire)

- Bouton **« Reçu PDF »** uniquement dans le détail d'une commande de l'espace vendeur.
- Visible seulement quand la commande est **payée** ou **livrée**. Le serveur refuse aussi (409) pour tout autre
  statut, même par accès direct.
- Un vendeur n'obtient que les reçus de sa boutique (commande d'une autre boutique → 404).
- Rien côté acheteur (pas de bouton sur la page de suivi, pas de lien public vers le reçu).

## Approches

1. **PDF fabriqué par le serveur (retenue).** Même document partout, chiffres lus dans la commande enregistrée,
   aucun poids ajouté au site des acheteurs. Coût : une dépendance serveur (pdfkit).
2. PDF fabriqué dans le téléphone (jsPDF). Pas de charge serveur, mais lent et fragile sur les vieux Android,
   alourdit le bundle, et les chiffres viennent du navigateur.

## Partage

- Téléphone (partage de fichiers disponible) : menu « Partager » du système avec le PDF joint → WhatsApp.
- Sinon (ordinateur) : téléchargement du fichier.
- Si le navigateur refuse le partage après le chargement (geste utilisateur expiré), le reçu reste prêt et un
  second appui le partage.
- Nom du fichier : `Recu-CMD-0012-<nom-boutique>.pdf` (caractères sûrs uniquement).

## Contenu (A4)

- En-tête : logo de la boutique (si disponible), nom, téléphone/WhatsApp, ville.
- Titre « Reçu », référence (CMD-0012), date de la commande, date d'émission (heure de Conakry).
- Client : nom, téléphone, lieu de livraison (ville, quartier, précisions).
- Tableau : article, quantité, prix unitaire (prix normal barré/indiqué si promo), sous-total ; promo éventuelle ;
  total en GNF (séparateur de milliers : espace).
- Mode de paiement (libellés de la vitrine) et statut « Payée » ou « Livrée ».
- Pied de page : **logo CM** (logo de la plateforme) + « Propulsé par ConakryMarket ».

## Mise en page (refonte du 2026-12-18)

Présentation seule, données inchangées : en-tête (identité de la boutique, petite marque ConakryMarket, « REÇU DE
COMMANDE » et référence en grand), bande d'informations sur trois colonnes (référence, date de commande, date
d'émission), bloc client sur fond clair, tableau Désignation / Qté / Prix unitaire / Sous-total aligné à droite pour
les montants, encadré sombre du total, mode de paiement et badge de statut, pied de page sur chaque page (logo CM,
« Propulsé par ConakryMarket », « Page x / n »). Pages suivantes : rappel boutique + référence et en-tête du tableau ;
le récapitulatif n'est jamais coupé entre deux pages.

Photos des produits : vignette carrée à gauche de chaque article (première photo du produit, Cloudinary seulement,
120 px), case grise si le produit n'a plus de photo ; au-delà de 40 articles, pas de photo. Logo de la boutique à
coins arrondis dans l'en-tête.

## Décisions laissées au constructeur (prises)

- Logo de la boutique : téléchargé seulement depuis `res.cloudinary.com` (pas d'URL arbitraire côté serveur),
  converti en JPEG par Cloudinary, délai et taille bornés ; en cas d'échec, le reçu sort sans logo.
- Logo CM : copie du `logo.jpg` du site dans les fichiers du serveur.
- Polices intégrées de pdfkit (Helvetica), qui couvrent les accents français.
