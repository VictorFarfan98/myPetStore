# MyPetStore Grooming

Spanish-first grooming operations app for a Guatemala pet store chain.

## Included

- Next.js App Router dashboard for grooming operations.
- Supabase RPC data access for branches, users, customers, pets, services, appointments, records, and notifications.
- Business-rule tests for appointment status transitions, groomer conflicts, reports, and reminder messages.

## Local development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. `SUPABASE_SERVICE_ROLE_KEY` is only for trusted server processes and must never reach the browser.

Useful commands:

```bash
pnpm lint
pnpm test
pnpm build
```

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
