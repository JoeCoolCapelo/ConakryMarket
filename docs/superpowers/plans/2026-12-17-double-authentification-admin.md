# 2FA obligatoire de l'admin — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** aucun accès à l'administration sans code TOTP ou code de secours.

**Architecture:** module `src/core/totp.js` (RFC 6238 + base32 + chiffrement), service `src/modules/auth/deuxFacteurs.service.js`, connexion admin en deux étapes avec un jeton temporaire signé par une clé dérivée, contrôle dans `trouverUtilisateurActif` ; écrans React dans la page de connexion et le Profil admin.

**Tech Stack:** Node `crypto` (HMAC-SHA1, HKDF, AES-256-GCM), `qrcode` (data URL), jsonwebtoken ; React, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-double-authentification-admin-design.md`

## Global Constraints
- TOTP : 6 chiffres, 30 s, SHA-1, fenêtre ±1, pas déjà utilisé refusé. Secret : 20 octets aléatoires, base32 sans `=`.
- Jeton temporaire : 5 min, `but: '2fa'`, clé `HKDF(JWT_SECRET, '2fa-jeton')` — `verifierJeton` doit le refuser.
- 5 échecs → `totp_echecs` bloque le jeton temporaire jusqu'à la prochaine connexion par mot de passe.
- 10 codes de secours `xxxx-xxxx` (alphabet sans caractères ambigus), seuls leurs SHA-256 stockés, usage unique.
- `creerAdmin` (tests) crée un admin avec 2FA actif ; les admins existants en base devront l'activer.
- Textes en français ; `npm test` et `npx vitest run` au vert.

## Review Focus
- Le jeton temporaire ne doit jamais ouvrir une route protégée.
- Code correct mais déjà utilisé (rejeu dans les 30 s) : refusé.
- Admin connecté avant l'activation : sa session est refusée après l'activation.
- Admin sans 2FA avec une ancienne session : refusé (doit passer par l'activation).
- Vendeurs : connexion strictement inchangée.

---

### Task 1: `src/core/totp.js`
Produces: `genererSecret() → base32`, `codeTotp(secretBase32, pas) → '123456'`, `verifierCode(secret, code, { dernierPas, maintenant }) → pas | null`, `urlOtpauth({ secret, email })`, `chiffrer(texte) / dechiffrer(texte)`, `genererCodesSecours() → { codes, hashes }`, `hacherCodeSecours(code)`.
- [ ] Tests RFC 6238 (secret ASCII `12345678901234567890`, T=59 → `287082`, T=1111111109 → `081804`), fenêtre ±1, rejeu refusé, chiffrement aller-retour et altération détectée, codes de secours uniques et normalisés.
- [ ] Implémenter ; commit.

### Task 2: connexion en deux étapes et activation
Files: migration `20261217170000_deux_facteurs`, `schema.prisma`, `auth.service.js`, `deuxFacteurs.service.js`, routes/contrôleur/validation, `core/jwt.js` (jeton 2fa), `tests/helpers/factories.js` (`creerAdmin` avec 2FA), tests `auth.deuxFacteurs.test.js`.
- [ ] Tests : connexion admin sans 2FA → `a_configurer` sans token ; préparer → QR ; activer avec bon code → session + 10 codes ; connexion suivante → `requis` ; vérifier TOTP → session ; code de secours → session, réutilisation refusée ; 5 échecs → jeton bloqué ; jeton 2fa refusé par `/auth/moi` ; session admin antérieure à l'activation refusée ; vendeur inchangé.
- [ ] Implémenter ; `npm test` ; commit.

### Task 3: profil, alertes, script
- [ ] Tests : régénérer les codes (code requis), désactiver (mot de passe + code ; session fermée ; email d'alerte), activation → email d'alerte ; script `--desactiver-2fa`.
- [ ] Implémenter ; commit.

### Task 4: site
Files: `pages/Login.jsx` (+ composants `components/auth/EtapeCode.jsx`, `ActivationDeuxFacteurs.jsx`), `services/auth.js`, `pages/admin/Profil.jsx`.
- [ ] Tests Vitest : étape code ; activation (QR, code, codes de secours, « J'ai noté mes codes » ouvre /admin) ; profil (statut, régénérer, désactiver).
- [ ] Implémenter ; build ; vérification navigateur ; commit.
