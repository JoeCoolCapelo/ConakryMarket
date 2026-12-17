# Double authentification (2FA) obligatoire du compte admin — conception

## Pourquoi
Le compte admin contrôle toutes les boutiques, les validations d'abonnement et les réglages. Un mot de passe volé ne
doit pas suffire : il faut aussi le téléphone de l'admin.

## Objectifs / non-objectifs
- Objectif : aucun accès à l'administration sans code TOTP (ou code de secours) ; 2FA **obligatoire** pour le rôle admin.
- Non-objectif : 2FA des vendeurs (plus tard si demandé), SMS, clés matérielles.
- Anti-objectif : s'enfermer dehors sans recours ; rendre la connexion des vendeurs plus lourde.

## Approches
1. **Obligatoire (choisie par l'utilisateur)** : à la connexion, un admin sans 2FA doit l'activer avant d'entrer.
2. Facultatif dans le Profil — écartée : rien n'oblige à l'activer.

## Fonctionnement
- **Appli** : toute appli TOTP (Google Authenticator, Microsoft Authenticator…). Codes à 6 chiffres, pas de 30 s,
  SHA-1 (RFC 6238), tolérance ±1 pas. Un même code ne sert qu'une fois (dernier pas utilisé mémorisé).
- **Connexion admin** : email + mot de passe → réponse sans session, avec `deux_facteurs: 'requis' | 'a_configurer'`
  et un jeton temporaire (5 min, signé avec une clé dérivée distincte : inutilisable comme session).
  - `requis` : écran « Code de votre application » (accepte aussi un code de secours) → session.
  - `a_configurer` : QR code + clé à saisir à la main → l'admin tape un code pour valider → 10 codes de secours
    affichés une seule fois → session.
- **Échecs** : 5 codes faux d'affilée invalident le jeton temporaire (il faut retaper le mot de passe) ; limiteur par IP.
- **Sessions existantes** : une session admin émise avant l'activation du 2FA, ou d'un admin sans 2FA, est refusée.
- **Profil admin** : « Double authentification : activée », régénérer les codes de secours (code requis),
  désactiver (mot de passe + code ; la session est fermée et le 2FA redemandé à la connexion suivante).
- **Alertes email** à l'activation et à la désactivation.
- **Dernier recours** : `node scripts/createAdmin.js --email … --desactiver-2fa` (exécuté sur le serveur).

## Données (`utilisateurs`)
`totp_secret` (chiffré AES-256-GCM, clé dérivée de JWT_SECRET par HKDF), `totp_secret_attente` (même chiffrement,
pendant l'activation), `totp_active_le`, `totp_dernier_pas`, `totp_echecs`, `codes_secours` (SHA-256 des codes
restants, `String[]`). Changer JWT_SECRET rend le 2FA illisible : désactiver avec le script puis réactiver.

## API
- `POST /api/auth/connexion` : inchangé pour les vendeurs ; admin → `{ deux_facteurs, jeton_2fa }`.
- `POST /api/auth/2fa/preparer` `{ jeton_2fa }` → `{ qr (data URL), cle }` (admin sans 2FA).
- `POST /api/auth/2fa/activer` `{ jeton_2fa, code }` → `{ token, user, boutique, codes_secours }`.
- `POST /api/auth/2fa/verifier` `{ jeton_2fa, code }` → `{ token, user, boutique }`.
- `POST /api/auth/2fa/codes-secours` `{ code }` (session admin) → `{ codes_secours }`.
- `POST /api/auth/2fa/desactiver` `{ mot_de_passe, code }` (session admin) → `{ message }`.
- `user.deux_facteurs` (booléen) dans la forme publique du compte.

## Laissé au constructeur
Format des codes de secours (`xxxx-xxxx`), libellés, mise en page des écrans.
