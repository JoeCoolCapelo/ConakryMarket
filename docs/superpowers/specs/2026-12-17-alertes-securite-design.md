# Alertes de sécurité (email + WhatsApp) — conception

Validée le 2026-12-17.

## Intention

Deux publics :

1. **Le titulaire d'un compte** (vendeur ou admin) est prévenu par email quand quelque chose de suspect touche
   *son* compte, pour réagir vite (changer son mot de passe).
2. **L'administrateur de la plateforme** est prévenu par **email et WhatsApp** quand le système détecte une
   attaque (compte admin visé, attaque en masse).

## Existant (ne change pas)

- Email au titulaire : mot de passe modifié (profil ou « oublié »), 2FA activé / désactivé.
- L'email d'un compte n'est pas modifiable : rien à surveiller.
- File d'attente `notifications` (outbox, réessais, `cle_unicite` pour dédoublonner, destinataire `role: 'admin'`).

## Comportement

### Alertes au titulaire (email)

| Événement | Règle | Dédoublonnage |
|---|---|---|
| Connexion depuis un nouvel appareil | Appareil absent des appareils connus du compte | — |
| Mauvais mots de passe répétés | 5 échecs de mot de passe en 1 h sur un compte existant | 1 par compte et par jour |
| Téléphone modifié | Ancien ≠ nouveau numéro (profil) ; l'email montre ancien et nouveau | — |

- Nouvel appareil : email avec date/heure (Africa/Conakry) et type d'appareil (« Chrome sur Android »), bouton
  « Sécuriser mon compte » vers `/mot-de-passe-oublie`. Jamais de lien de connexion ni de code.
- **Premier appareil après la mise en place** : si le compte n'a encore aucun appareil connu, l'appareil est
  enregistré **sans alerte** (évite d'alerter tout le monde le jour du déploiement).
- Pour un admin, l'appareil est contrôlé à l'ouverture de la session (après le code 2FA ou l'activation).

### Alertes d'attaque (admin, email + WhatsApp)

| Événement | Règle | Dédoublonnage |
|---|---|---|
| Compte admin visé | Mauvais mot de passe **ou** mauvais code 2FA sur un compte admin | 1 par heure |
| Connexion admin depuis un nouvel appareil | Comme ci-dessus, sur un compte admin | — |
| 2FA admin désactivé | Désactivation par le profil | — |
| Attaque en masse | ≥ 20 échecs de connexion (tous comptes, emails inconnus compris) en 10 min | 1 par heure |

- L'alerte en masse donne le nombre d'échecs et de comptes distincts visés.
- Le message WhatsApp est court et **sans donnée personnelle** (pas d'email complet, pas de mot de passe) :
  « ConakryMarket — alerte sécurité : 37 échecs de connexion en 10 min. Détails par email. »

## Approches considérées

- **Appareil** : (a) identifiant aléatoire gardé par le navigateur — **retenu**, stable même quand l'adresse IP
  mobile change ; (b) empreinte IP + navigateur — fausses alertes en Guinée (IP mobiles changeantes) ;
  (c) alerte à chaque connexion — trop d'emails, ignorés.
- **Comptage des échecs** : (a) petit journal en base — **retenu**, survit aux redémarrages et sert de trace ;
  (b) compteur en mémoire — perdu au redémarrage de Render.
- **WhatsApp** : (a) passer par la même file que les emails avec un canal `whatsapp` — **retenu**, réessais
  gratuits ; (b) appel direct au moment de l'événement — perdu si CallMeBot ne répond pas.

## Comment (décidé)

- **Appareil** : le site génère un identifiant aléatoire (localStorage) et l'envoie dans un en-tête
  `X-Appareil` sur la connexion et les étapes 2FA. Le serveur garde ses **empreintes sha256** dans
  `utilisateurs.appareils_connus` (10 au plus, les plus anciens sortent). Sans en-tête valide : traité comme
  un appareil inconnu, sans être enregistré. Type d'appareil déduit du User-Agent (navigateur + système).
- **Journal** : table `echecs_connexion` (`id`, `utilisateur_id` nullable, `type` : `mot_de_passe` |
  `code_2fa`, `cree_le`). Aucune IP ni email en clair. Purge des lignes de plus de 30 jours par le planificateur.
- **Dédoublonnage** : par `cle_unicite` avec une tranche de temps (ex. `securite.admin_vise:2026-12-17T14`,
  `auth.echecs_repetes:<id>:2026-12-17`).
- **WhatsApp** : colonne `canal` (`email` par défaut | `whatsapp`) sur `notifications` ; l'envoi passe par
  l'API CallMeBot (`GET https://api.callmebot.com/whatsapp.php?phone=…&text=…&apikey=…`). Configuration par
  `CALLMEBOT_TELEPHONE` et `CALLMEBOT_APIKEY` (Render). Sans configuration : aucune notification WhatsApp
  n'est mise en file, les emails partent seuls. L'URL (qui contient la clé) n'est jamais journalisée.
- Les alertes ne bloquent jamais une connexion : un échec d'enregistrement d'alerte est journalisé, pas propagé.

## Non-objectifs

- Pas de blocage automatique d'IP ni de compte (les limiteurs existants restent).
- Pas de page « appareils connectés » ni de déconnexion à distance.
- Pas d'alerte pour les clients (ils n'ont pas de compte).

## Ce que l'utilisateur fait lui-même

Activer CallMeBot depuis son WhatsApp, puis ajouter `CALLMEBOT_TELEPHONE` et `CALLMEBOT_APIKEY` sur Render.
Il ne communique jamais la clé.
