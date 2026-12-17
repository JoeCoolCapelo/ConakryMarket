# Vérification de l'email à l'inscription — conception courte

## Pourquoi
L'email du vendeur est le seul moyen de récupérer son compte (« Mot de passe oublié ») et le canal
des alertes (abonnement, commandes). Une adresse fausse ou mal tapée = compte perdu au premier oubli.

## Objectifs / non-objectifs
- Objectif : une boutique n'est visible du public qu'une fois l'email de son propriétaire confirmé.
- Le vendeur garde l'accès immédiat à son tableau de bord (promesse « 5 minutes »).
- Non-objectif : changement d'email (n'existe pas dans le profil), vérification du téléphone.
- Anti-objectif : bloquer un compte existant (CAPELO'S SHOP, démos, admin).

## Approches
1. **Boutique cachée tant que non confirmée (choisie par l'utilisateur)** : accès complet au tableau de bord,
   vitrine « Boutique en préparation » jusqu'au clic.
2. Simple rappel (bandeau seulement) : rien n'oblige à confirmer — écartée.
3. Connexion bloquée avant confirmation : un email Brevo perdu bloque tout — écartée.

## Fonctionnement décidé
- **Un seul email** : l'email de bienvenue porte le bouton « Confirmer mon adresse » (lien valable 48 h,
  jeton après `#` comme la réinitialisation). Il devient « sensible » (contenu purgé après envoi).
- **Bandeau** orange en haut du tableau de bord tant que non confirmé : « Confirmez votre adresse … pour publier
  votre boutique », bouton « Renvoyer l'email » (un envoi toutes les 2 min, 5 par 24 h au plus).
  Le renvoi envoie un email dédié « Confirmez votre adresse email ».
- **Page `/confirmer-email`** : confirme, affiche « Adresse confirmée », la boutique est visible immédiatement.
  Lien invalide/expiré/déjà utilisé : message clair + invitation à renvoyer depuis le tableau de bord.
- **Vitrine** : boutique dont le propriétaire n'a pas confirmé → `disponible: false`, `en_preparation: true` ;
  la page affiche « Boutique en préparation » (le suivi de commande reste lisible, comme aujourd'hui).
  L'aperçu Open Graph suit la même règle.
- **Comptes existants** : la migration les marque confirmés (`email_verifie_le = cree_le`). Le seed aussi.

## Données
`utilisateurs` : `email_verifie_le` (timestamptz, null = non confirmé), `verif_email_hash` (SHA-256 du jeton),
`verif_email_expire`. Seul le hash est stocké (comme `reset_token_hash`).

## API
- `POST /api/auth/confirmer-email` `{ jeton }` (public, limiteur d'inscription) → 200 `{ message }`,
  400 `LIEN_INVALIDE` sinon. Usage unique.
- `POST /api/auth/renvoyer-confirmation` (connecté) → 200 `{ message }` ; déjà confirmé → 200 sans envoi ;
  trop tôt / plafond → 429 `TROP_DE_REQUETES`.
- Le compte renvoyé par inscription / connexion / moi inclut `email_verifie` (booléen).

## Laissé au constructeur
Libellés exacts, placement du bandeau dans la mise en page du tableau de bord.
