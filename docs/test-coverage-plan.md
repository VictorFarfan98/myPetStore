# Integration and RLS Test Coverage Plan

## Current state

The repository already has useful unit, server-action, business-rule, and component-flow tests. Most Supabase gateways are mocked, so the main remaining gap is verification against real PostgreSQL, RPC authorization, RLS, and Storage policies.

The goal is to add a small integration layer without duplicating the existing unit tests or introducing a second test framework.

## Scope

### In scope

- Real Supabase RPC calls against a disposable local Supabase instance.
- Authentication and branch-scoping behavior.
- Role permissions for grooming operations.
- Transactional business rules enforced by PostgreSQL.
- Private Storage upload/read behavior and signed URLs.
- A repeatable local and CI command.

### Out of scope for the first pass

- Full browser end-to-end coverage.
- Performance/load testing.
- Testing Supabase internals.
- Running destructive database setup against a shared or production database.
- Replacing existing unit or component tests.

## Required tooling

- Supabase CLI.
- Docker, required by the local Supabase stack.
- Existing Vitest and Supabase JavaScript dependencies.
- A dedicated test environment file containing only local test values.

Do not point these tests at production or a shared project. The local database may be reset freely.

## Test database lifecycle

Use the existing `pnpm db:reset:local` command for database initialization. It
temporarily disables automatic migrations, starts and resets the local
database, applies `setup.sql`, `rpc.sql`, and `supabase_storage.sql`, restores
the migration setting, and applies all migrations.

The integration workflow should:

1. Run `pnpm db:reset:local`.
2. Seed deterministic Auth, profile, branch, catalog, customer, pet, appointment, service-record, payment, coupon, and Storage fixtures.
3. Run integration tests.
4. Stop the local stack when the workflow is complete, if the environment requires cleanup.

Use the existing Supabase migration workflow. Do not edit an existing migration. Do not run `setup.sql` against a database containing data that must be preserved.

## Fixture model

Create at least:

- Two active branches: Branch A and Branch B.
- One active user for each relevant role: administrator, propietario, encargado, groomer, and driver.
- A groomer assigned to Branch A.
- A driver assigned to Branch B.
- A customer and pet visible from Branch A.
- An appointment and service record in Branch A.
- An overlapping appointment, documenting that the current appointment RPCs do not reject groomer conflicts.
- A completed service record with payments.
- A valid, expired, redeemed, and wrong-service coupon.
- Private Storage objects under the expected `services/{appointment}/{moment}/` paths.

Fixtures must use deterministic IDs or captured IDs returned by the database. Tests should not depend on insertion order.

## Authorization matrix

Each row should have at least one allow and one deny assertion where applicable.

| Area | Administrator / propietario | Encargado | Groomer | Driver |
| --- | --- | --- | --- | --- |
| Global catalog reads | Allow | Allow | Verify documented scope | Verify documented scope |
| Global catalog changes | Allow | Deny unless documented | Deny | Deny |
| Branch A records | Allow | Allow for assigned branch | Allow for assigned/assigned-work records | Allow for assigned branch |
| Branch B records | Allow | Deny when unassigned | Deny when unassigned | Allow only when assigned |
| Payments (read / manual write) | Allow | Allow | Read assigned work; manual deny | Read assigned branch; manual deny |
| Reports | Allow | Allow | Deny | Deny |
| Audit records | Global visibility | Assigned-branch visibility | Verify documented scope | Verify documented scope |
| User and branch administration | Allow | Deny | Deny | Deny |

Use `setup.sql`, `rpc.sql`, and the ordered migrations as the final authority. The current worker-role migration allows `encargado` to query reports and replace payments on accessible in-progress records. `groomer` and `driver` cannot replace manual payments, but can use the automatic Q0 payment flow when its conditions are satisfied.

## Priority integration tests

### Authentication

- Anonymous RPC calls are rejected.
- Inactive users cannot use operational RPCs.
- An authenticated user can only act within their documented role and branch scope.

### Branch and row-level security

- A Branch A user cannot read Branch B appointments, records, payments, or audit rows.
- A user cannot modify a record that is outside their branch scope.
- Groomer visibility follows assigned-work rules, including cross-branch support where documented.
- Inactive customers, pets, appointments, and services are hidden where the RPC contract requires it.

### Appointments

- A valid appointment is created through the RPC.
- Invalid IDs, dates, origins, and price configuration are rejected.
- Overlapping groomer appointments are currently accepted by the appointment RPCs; retain a regression assertion for this behavior and track conflict enforcement separately.
- Cancellation updates dependent workflow state correctly.

### Service records

- A service record can be started only for an accessible appointment.
- Duplicate service records are rejected.
- Completion requires valid signatures, configured service data, and valid photos where required.
- A completed record cannot be edited by a role that lacks permission.

### Payments and coupons

- Payment replacement succeeds only when the total matches the service amount.
- Invalid or negative amounts are rejected.
- Coupon redemption is limited to the correct customer and service.
- Expired, redeemed, inactive, or wrong-service coupons are rejected.
- Concurrent or repeated redemption cannot consume the same single-use coupon twice.

### Storage

- An authenticated user can upload only to an allowed service path.
- An anonymous user cannot upload or read private service objects.
- The Storage policy restricts reads to `services/...` objects belonging to accessible appointments; assert denial for inaccessible records and access for authorized records.
- Authorized photo reads return short-lived signed URLs.
- The application validates image MIME type and the 10 MB limit before upload. Storage validates the `services` prefix, appointment access, moment, and bucket MIME/size limits; the photo RPC also validates the `services/` path prefix and `ingreso`/`egreso` moment filter.

## Test organization

Keep integration tests separate from fast unit tests, for example:

```text
test/integration/
  auth.integration.test.ts
  rls.integration.test.ts
  appointments.integration.test.ts
  service-records.integration.test.ts
  payments.integration.test.ts
  storage.integration.test.ts
  fixtures.ts
  clients.ts
```

Reuse existing domain and action tests. Integration tests should assert database behavior, returned SQLSTATE codes, visibility, and transaction boundaries rather than duplicate every form-validation case.

## CI workflow

Add a separate integration command after the local workflow is stable:

```bash
pnpm test:integration
supabase stop
```

The CI job should fail if the local database cannot start, migrations fail, fixtures cannot be created, or any authorization assertion fails. Keep the existing unit test command fast and independent from Docker.

## Completion criteria

The first pass is complete when:

- Every role in the authorization matrix has at least one allow and deny assertion.
- Cross-branch reads and writes are covered.
- The highest-risk appointment, completion, payment, and coupon transactions are tested against real RPCs.
- Private Storage behavior is covered.
- The integration suite can reset and run from a clean local database.
- CI runs the suite without production credentials.
- Existing lint and unit-test commands remain unchanged.

## Codex prompts

### 1. Inspect and propose

```text
Read AGENTS.md, README.md, docs/database.md, docs/rpc.md, package.json, the Supabase config, all migrations, and the existing test files. Do not edit anything yet.

Produce a concrete integration-test implementation plan for this repository. Identify the local Supabase setup command, fixture dependencies, authentication bootstrap approach, RPCs to test, RLS boundaries, Storage policies, and any blockers. Reuse Vitest and existing dependencies. Do not propose a new test framework or modify existing migrations.
```

### 2. Build the local integration harness

```text
Implement only the local Supabase integration-test harness described in docs/test-coverage-plan.md.

First inspect the repository instructions and existing tests. Add the smallest possible fixture and client helpers under test/integration. Use deterministic local fixtures and authenticated user sessions. Do not use a production or shared Supabase project. Do not modify existing migrations, application behavior, or unrelated tests.

Use the existing `db:reset:local` and `test:integration` package scripts; do not add a duplicate reset command. Then run the relevant type check and lint. Run integration tests only after the harness is complete and report exact results.
```

### 3. Add the RLS authorization matrix

```text
Using docs/test-coverage-plan.md as the scope, add integration tests for anonymous access, inactive users, role permissions, branch scoping, groomer cross-branch assignment rules, and audit visibility.

Use real Supabase RPC calls and sessions. Assert both allowed and denied behavior, stable SQLSTATE codes where documented, and absence of protected rows. Do not weaken RLS or duplicate authorization logic in application code. Do not edit existing migrations. Run only the new integration tests plus lint and type checking.
```

### 4. Add transactional business-rule coverage

```text
Add real-database integration tests for appointments, service records, payments, and coupons using the fixtures in docs/test-coverage-plan.md.

Cover the current appointment-overlap behavior (the RPC accepts overlapping groomer appointments), duplicate records, completion validation, exact payment totals, invalid amounts, coupon eligibility, expiration, redemption, and repeated single-use redemption. Assert atomic behavior where the RPC contract promises it. Keep existing unit tests unchanged and avoid adding dependencies.
```

### 5. Add private Storage coverage

```text
Add integration tests for the private petstore Storage bucket and service-photo workflow.

Verify authenticated upload, anonymous denial, denial for inaccessible `services/` records, authorized reads across branches, signed URL generation, allowed service paths, invalid paths, application-level file-size/type validation, and intake/egress separation. Use local fixtures only. Preserve the existing private-bucket contract and do not expose privileged credentials to client code.
```

### 6. Add CI execution

```text
Make the local Supabase integration suite runnable in CI with the smallest provider-neutral change.

Inspect the current package manager, Supabase config, repository scripts, and available CI configuration before editing. Use the existing `pnpm test:integration` command; it resets the disposable local database before running the suite. Keep unit tests independent from Docker, never use production credentials, and report every command run and its result.
```

### 7. Review the finished coverage

```text
Review the integration-test implementation against docs/test-coverage-plan.md and AGENTS.md.

Check fixture isolation, branch and role coverage, authentication setup, transaction assertions, Storage privacy, secret handling, test determinism, migration safety, and CI repeatability. Report only concrete gaps with file locations and the smallest recommended fix. Do not make changes.
```
