# ConakryMarket

Plateforme e-commerce pour les petits commerçants guinéens (inspirée de Jumia / Amazon).

## Architecture du Projet

Le projet est divisé en deux parties :
- **Backend** (`conakrymarket-backend/`) : API REST Node.js, Express, PostgreSQL (Prisma)
- **Frontend** (`conakrymarket-frontend/`) : Application React, Vite, Tailwind CSS

ConakryMarket est une plateforme multi-boutiques : chaque marchand a sa vitrine (`/b/<slug>`), son dashboard (`/dashboard`) et un administrateur gère la plateforme (`/admin`).

---

## Lancer en local

### Prérequis
- Node.js (v20+)
- PostgreSQL 16 (une base Supabase en production, ou n'importe quel PostgreSQL en local)
- Docker (uniquement pour la base de test)

### 1. Base de test (Docker)

```bash
cd conakrymarket-backend
npm run db:test:up     # postgres:16 sur localhost:54329
# ... lancer les tests du backend (voir plus bas) ...
npm run db:test:down
```

### 2. Backend

```bash
cd conakrymarket-backend
npm install
cp .env.example .env   # puis renseigner DATABASE_URL, DIRECT_URL, JWT_SECRET (32 caractères min.), CORS_ORIGINS
npm run db:migrate     # applique les migrations (prisma migrate deploy)
npm run db:seed        # formules Starter/Pro et réglages plateforme par défaut (idempotent)
npm run dev            # serveur sur http://localhost:5000
npm test               # tests (nécessite la base de test lancée avec npm run db:test:up)
```

Avec Supabase, `DATABASE_URL` pointe vers le pooler (port 6543, `?pgbouncer=true`) et `DIRECT_URL` vers la connexion directe (port 5432) utilisée par les migrations.

Le seed crée aussi un administrateur si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont définis. Pour créer ou promouvoir un administrateur (le mot de passe n'est jamais passé en argument) :

```bash
ADMIN_PASSWORD='<mot-de-passe-8-caracteres-min>' npm run admin:create -- --email admin@exemple.com --nom "Admin"
```

### 3. Frontend

Dans un nouveau terminal :

```bash
cd conakrymarket-frontend
npm install
npm run dev            # http://localhost:5173, les appels /api sont redirigés vers le backend (port 5000)
npm test               # tests Vitest
npm run build          # build de production
```

Le proxy `/api` vise `http://localhost:5000` par défaut ; pour une autre adresse, définir `VITE_API_URL` dans `conakrymarket-frontend/.env` ou dans l'environnement (voir `.env.example`) ; le serveur de dev doit être relancé après modification.

### Déploiement

Voir le guide [docs/deploiement.md](docs/deploiement.md) (Supabase + Render, blueprint `render.yaml`).

### Intégration continue

La CI (`.github/workflows/ci.yml`) lance `npm test` du backend, puis `npm test`, `npm run build` et `npm run verifier:bundle` (contrôle de la taille et du découpage du bundle) du frontend.
