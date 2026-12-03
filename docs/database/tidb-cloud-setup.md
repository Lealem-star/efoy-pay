# TiDB Cloud & Prisma 7 Configuration Guide

Efoy Pay uses **TiDB Cloud** (MySQL-compatible) as its database, managed with **Prisma ORM (`7.10.1`)** and the official `@prisma/adapter-mariadb` driver adapter.

## 1. Environment Configuration

Copy `services/api/.env.example` to `services/api/.env` and supply your real TiDB Cloud connection string:

```env
DATABASE_URL="mysql://USERNAME:PASSWORD@HOST:4000/DBNAME?sslaccept=strict"
```

- Replace `USERNAME`, `PASSWORD`, `HOST`, and `DBNAME` with the values from your TiDB Cloud cluster **Connect** dialog.
- TiDB Cloud Serverless / Dedicated endpoints typically use port `4000` and require TLS/SSL (`sslaccept=strict`).
- Never commit `services/api/.env` or any real credentials to Git.

## 2. How SSL Is Enforced

1. **Prisma CLI (`prisma7.config.ts`)**: Reads `DATABASE_URL` via `dotenv/config` for schema validation, client generation, and migrations (`sslaccept=strict` in the URI).
2. **Runtime Client (`services/api/src/config/prisma.ts`)**: Parses `DATABASE_URL` into a `MariaDB` pool configuration and explicitly sets `ssl: { rejectUnauthorized: true }` when `sslaccept=strict` (or `ssl=true`, or any non-local host) is used.
3. **Optional Custom CA Certificate**: If your environment requires a custom root CA PEM file, set `DB_SSL_CA_PATH` in `services/api/.env`.

## 3. Verification & Migration Commands

Run from the repository root:

```bash
# Validate Prisma schema syntax
npm run prisma:validate

# Generate Prisma Client
npm run prisma:generate

# Verify live TiDB Cloud connectivity (executes SELECT 1 without logging credentials)
npm run db:verify
```

Once requirements and schema models are finalized in later phases, apply migrations from `services/api/`:

```bash
npx prisma migrate dev --name <migration_name>
```
