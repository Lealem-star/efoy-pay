# Efoy Pay (እፎይ ፔይ)

**Organization:** Enqopa Technologies PLC  
**Product:** Multi-tenant digital payment and merchant operations platform for Ethiopia.

> **Status:** Project initialization phase only. Core development foundations are in place for the backend API, web administration portal, mobile application, and database configuration. Business features, authentication, and AddisPay transactions will be built in subsequent phases.

---

## Technology Stack

- **Mobile Application (`apps/mobile`)**: Flutter (3.50.1), Dart (3.14.0), Material 3, REST API integration (`http`)
- **Web Administration (`apps/web`)**: React (19.x), TypeScript (7.x), Vite (8.x), Tailwind CSS (4.x), React Router (8.x), Axios
- **Backend API (`services/api`)**: Node.js, Express.js (5.x), TypeScript (7.x), REST API (`/api/v1`)
- **Database**: TiDB Cloud (MySQL-compatible), Prisma ORM (7.10.1), `@prisma/adapter-mariadb`
- **External Payment Integration (Future)**: AddisPay (not implemented during initialization)

---

## Project Structure

```text
efoy-pay/
├── apps/
│   ├── mobile/                 # Flutter + Material 3 mobile application
│   │   ├── lib/
│   │   ├── test/
│   │   └── pubspec.yaml
│   └── web/                    # React + Vite + Tailwind web admin portal
│       ├── public/
│       ├── src/
│       │   ├── assets/
│       │   ├── components/
│       │   ├── hooks/
│       │   ├── layouts/
│       │   ├── pages/
│       │   ├── routes/
│       │   ├── services/
│       │   ├── types/
│       │   └── utils/
│       └── package.json
├── services/
│   └── api/                    # Express + TypeScript + Prisma REST API
│       ├── prisma/
│       ├── src/
│       │   ├── config/
│       │   ├── middleware/
│       │   ├── modules/
│       │   ├── routes/
│       │   ├── services/
│       │   ├── utils/
│       │   ├── app.ts
│       │   └── server.ts
│       ├── tests/
│       └── package.json
├── docs/
│   ├── api/
│   ├── architecture/
│   ├── database/
│   ├── deployment/
│   └── requirements/
├── infrastructure/
│   ├── database/
│   └── deployment/
├── scripts/
├── backups/
├── .gitignore
├── package.json
└── README.md
```

---

## Installation Prerequisites

- **Node.js** (v20+ recommended; verified with v26.13.1) and **npm**
- **Flutter SDK** (verified with 3.50.1 / Dart 3.14.0)
- **Git**
- A **TiDB Cloud** cluster (when ready to connect the database)

---

## Setup Commands

Install dependencies for each independently executable application:

```bash
# 1. Backend API
npm --prefix services/api install
npm run prisma:generate

# 2. Web Administration App
npm --prefix apps/web install

# 3. Flutter Mobile App
cd apps/mobile && flutter pub get
```

---

## Environment Configuration

### Backend (`services/api`)

1. Copy `services/api/.env.example` to `services/api/.env`.
2. Configure server and CORS values (`PORT`, `CORS_ORIGIN`).
3. Set `DATABASE_URL` when ready to connect to TiDB Cloud:

```env
DATABASE_URL="mysql://USERNAME:PASSWORD@HOST:4000/DBNAME?sslaccept=strict"
```

### Web (`apps/web`)

1. Copy `apps/web/.env.example` to `apps/web/.env` if overriding the default API URL:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

### Mobile (`apps/mobile`)

Pass runtime defines to Flutter when needed:

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 --dart-define=APP_ENV=development
```

---

## Development Commands

From the repository root:

```bash
# Start Backend API (watch mode) -> http://localhost:4000/api/v1/health
npm run dev:api

# Start React Web App -> http://localhost:5173
npm run dev:web

# Start Flutter Mobile App
npm run dev:mobile

# Run Backend Tests
npm run test:api

# Run Flutter Tests
npm run test:mobile

# Build Web App
npm run build:web

# Build Backend API
npm run build:api

# TypeScript Checks (API + Web)
npm run typecheck

# Validate Prisma Schema
npm run prisma:validate

# Verify TiDB Cloud Connection (requires DATABASE_URL in services/api/.env)
npm run db:verify
```

---

## TiDB Cloud Connection Instructions

See [docs/database/tidb-cloud-setup.md](docs/database/tidb-cloud-setup.md) for full details on SSL enforcement (`sslaccept=strict`), `prisma7.config.ts`, and running `npm run db:verify`.
