# MyPetStore Grooming

Spanish-first grooming operations app for a Guatemala pet store chain.

## Included

- Next.js App Router dashboard for grooming operations.
- Supabase RPC data access for branches, users, customers, pets, services, appointments, records, and notifications.
- Business-rule tests for appointment status transitions, groomer conflicts, reports, and reminder messages.

## Local development

The repository uses pnpm and a `pnpm-lock.yaml`. Use pnpm as the canonical package manager; do not install dependencies with npm or create a second lockfile.

Prerequisites:

- Node.js 22.
- pnpm 10.34.5.
- Docker Desktop running.
- Supabase CLI installed and available as `supabase`.

The pnpm version is pinned in `package.json`. The `pnpm-workspace.yaml` configuration allows the native build scripts required by `esbuild`, `sharp`, and `unrs-resolver` during installation.

### New developer setup

From a fresh clone:

```bash
pnpm install
pnpm db:reset:local
```

The reset command recreates `.env` from `.env.example` and fills in the local Supabase URL, publishable key, anon key, and service-role key. The `.env` file is ignored and must never be committed.

Create the local administrator and start the app:

```bash
pnpm db:bootstrap:local
pnpm dev
```

Open `http://localhost:3000` and log in with:

- Username: `admin`
- Password: `LocalAdmin123!`

The bootstrap password is local-only. To use different credentials:

```bash
LOCAL_ADMIN_USERNAME=yourname LOCAL_ADMIN_PASSWORD='a-local-password' pnpm db:bootstrap:local
```

### Existing developer workflow

If the local Supabase stack is already initialized, start the services if needed and run the app:

```bash
supabase start
pnpm dev
```

Use `pnpm db:reset:local` only when you need a clean local database or want to reinstall the complete schema and migration set. It is destructive to local data. Re-run `pnpm db:bootstrap:local` after a reset because the reset removes Auth users and profiles.

If you only need to apply pending migrations while preserving local data:

```bash
supabase migration up --local
```

Load the catalog and system data from `basic-db-dump.json` into the local database:

```bash
pnpm db:seed:data
```

Stop the local Supabase services with `supabase stop`. Supabase Studio is available at `http://127.0.0.1:54323`.

### Useful commands

```bash
pnpm dev
pnpm lint
pnpm test
pnpm test:integration
pnpm build
```

Integration tests require Docker and reset the local database before running. Local Supabase email is kept separate from Gmail; do not put production Gmail credentials in the local `.env`.

If you use npm with dependencies already installed, the equivalent script commands are `npm run dev`, `npm run db:reset:local`, and `npm run db:bootstrap:local`. Keep dependency installation and lockfile changes on pnpm.

### Production environment

Production Supabase credentials must be configured in the deployment environment. Do not point a local `.env` at production, commit secrets, or use the local service-role key in browser code.

For local production debugging, copy `.env.production.example` to `.env.production.local`, fill in the production Supabase values, and run `pnpm dev:prod`. The local `.env` remains unchanged; `.env.production.local` is ignored by git.

## Documentation

- [Database, security, storage, and operations](docs/database.md)
- [RPC conventions and reference](docs/rpc.md)

## Core conventions

- UI language: Spanish.
- Currency: GTQ.
- Timezone: `America/Guatemala`.
- Supabase RPCs are the primary application data-access interface.
- The private `petstore` Storage bucket uses server-generated signed URLs.

The SQL files and migrations are the source of truth for the database schema, RLS policies, and RPC contracts.
