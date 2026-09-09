# Version 1.0

## Purpose

This is the proposed first sequence of improvements for testability, maintainability, and safe growth. Each item is intentionally independent so it can be executed with its prompt in a separate task.

The default test suite must remain database-free. Supabase integration tests, if added, must use a disposable local instance and a separate command.

The architecture target is a light Onion/Clean Architecture: pure domain code at the center, application use cases around it, infrastructure adapters outside, and React/Server Actions at the presentation edge. Use functions for pure logic and classes only when a use case or adapter has meaningful dependencies.

## 01 — Establish the test baseline

### Main text

Run the existing Vitest suite and record the current result before changing behavior. Do not modify application code in this step.

### Individual prompt

> Inspect the repository instructions, `package.json`, `pnpm-lock.yaml`, and Vitest configuration. Run the existing test command with the repository's package manager. Report the number of passing and failing tests, any pre-existing failures, and whether the suite makes network or Supabase calls. Do not modify files and do not add dependencies.

## 02 — Add minimal characterization tests

### Main text

Before refactoring, add only a small safety net around the most important existing behavior. Full coverage comes later; these tests exist to detect accidental behavior changes during the refactor.

### Individual prompt

> Add a small set of characterization tests for the current behavior of appointment transitions, groomer conflicts, reminder messages, payment rounding, and the service-sheet signature requirement. Reuse existing Vitest conventions. Keep these tests deterministic and database-free. Do not refactor production code, add dependencies, or attempt comprehensive coverage. Run only the affected tests afterward.

## 03 — Refactor the domain and shared modules

### Main text

Separate domain responsibilities without changing behavior. Split `business-rules.ts` by responsibility and keep shared helpers as focused modules, not a global `Utils` class.

### Individual prompt

> Refactor the pure logic without changing behavior. Split `lib/business-rules.ts` into focused modules such as appointment rules, date/time, reports, and reminder formatting. Keep focused helpers such as `date-time.ts`, `phone.ts`, `money.ts`, and `validation.ts` under a shared/domain area as appropriate. Do not create a global `Utils` class, do not create one file per trivial function, and do not add new dependencies. Preserve existing exports or update imports consistently. Run the characterization tests and type/lint checks relevant to the changed files.

## 04 — Introduce light Onion boundaries

### Main text

Separate presentation, application, domain, and infrastructure responsibilities for the highest-risk flows. Keep the migration incremental and avoid moving every file at once.

### Individual prompt

> Refactor the highest-risk flows toward a light Onion structure. Keep domain rules free of Next.js and Supabase imports. Move meaningful orchestration such as creating appointments, completing service records, replacing payments, and applying coupons into application use-case modules. Keep RPC, Supabase, email, and storage code in infrastructure adapters; keep Server Actions focused on FormData parsing, calling a use case, translating errors, and revalidating paths. Use React functions for components and classes only where a use case or adapter has meaningful dependencies. Do not create a DI container or rewrite unrelated modules. Preserve behavior and run the characterization tests.

## 05 — Add targeted dependency injection

### Main text

After the structural refactor, add dependency injection only at real external boundaries. Do not introduce a framework, service locator, or global container.

### Individual prompt

> Review the refactored application boundaries and add only the smallest useful injection seams. Prefer the existing `EmailProvider` interface and `rpcCall(..., client?)` pattern. Add focused ports/adapters for Supabase, email, or storage only when they make a real use case easier to test or support an alternate implementation. Do not add interfaces for every type, a DI container, service locator, factory hierarchy, or classes with no meaningful state/dependencies. Preserve runtime behavior and run the relevant tests.

## 06 — Expand pure and helper-level coverage

### Main text

Once the mechanical refactor is stable, add comprehensive coverage for pure domain and shared behavior. Keep the suite database-free.

### Individual prompt

> Expand Vitest coverage for the extracted domain and shared modules. Cover lifecycle boundaries, appointment overlap edges, terminal statuses, Guatemala date formatting, missing timestamps, duration calculations, report aggregation, pet history ordering, phone/email validation, money rounding, and email provider configuration. Prefer public behavior over private implementation details. Do not use Supabase, add snapshots, or add dependencies.

## 07 — Test Server Actions with mocked boundaries

### Main text

Test validation, RPC parameter mapping, Spanish error translation, and cache revalidation without writing to Supabase.

### Individual prompt

> Add Vitest tests for the highest-risk Server Actions, starting with `citas`, `registros-servicio`, `pagos`, `cupones`, and `paquetes`. Mock RPC adapters, external providers, and `revalidatePath`. Verify invalid form data does not call infrastructure, valid data maps to expected inputs, known SQLSTATE codes produce correct Spanish messages, successful mutations revalidate expected paths, and money/coupon rules reject inconsistent input. Keep the normal suite database-free and do not add a DI container.

## 08 — Split the grooming UI by responsibility

### Main text

Refactor only the large grooming client component into cohesive React components. Keep JSX with its component logic; do not create separate HTML files.

### Individual prompt

> Refactor `hojas-browser.tsx` into the smallest coherent set of React component files, preserving current UI and behavior. Separate the signature pad, photo previews, payment editor, service-sheet form, completion form, and rating modal only where the split improves ownership or testability. Keep server actions and browser-only code on the correct side of the Client Component boundary. Avoid a new component framework, global state, generic form abstraction, or HTML files. Run TypeScript/lint checks relevant to the changed files.

## 09 — Add focused UI workflow tests

### Main text

Use Testing Library for critical user workflows, not broad snapshots. Keep actions, adapters, and Supabase mocked.

### Individual prompt

> Add focused Vitest and Testing Library tests for creating or editing an appointment, role-based read-only agenda behavior, saving a grooming sheet, signature validation before intake, and saving payments whose total matches the service total. Mock use cases or Server Actions, photo uploads, router refreshes, and external UI dependencies as needed. Assert accessible labels, buttons, alerts, disabled states, and submitted values. Do not add snapshots, Supabase writes, or new dependencies.

## 10 — Remove unsafe debug logging

### Main text

Remove logs that print form data, payment values, full inputs, or raw RPC results. Keep only safe server-side operational logs.

### Individual prompt

> Inspect logging in `lib/` and any other places, especially payment, grooming-sheet, RPC, and email delivery flows. Remove debug logs that expose form data, payment details, full parameters, or raw RPC results. Preserve concise server-side error logs needed for operations, without secrets or user-sensitive payloads. Do not change user-visible messages or business behavior. Run lint after the edit.

## 11 — Add optional local Supabase integration coverage

### Main text

Only after unit, action, and UI tests are stable, add a separate integration suite for database contracts that cannot be proven with mocks: RLS, authorization, atomic completion, coupon redemption, payment replacement, and audit behavior.

### Individual prompt

> Determine whether the repository's local Supabase stack can run safely with the existing migrations and seed configuration. If it can, add a separate opt-in integration test command that targets only the disposable local instance. Cover the smallest set of high-risk RPC and RLS contracts: role/branch access, service completion atomicity, coupon redemption, payment consistency, and audit creation. Isolate or reset fixtures predictably, never use hosted or production Supabase, never use `setup.sql` against an existing database, and document the command. If the local stack is unavailable, report the blocker without adding a fake integration harness.
