# Scalable Optimizations

This file turns the scalability audit into small, independent implementation conversations. Run the prompts in order. Each prompt is intentionally narrow so the change can be reviewed and reverted without mixing unrelated work.

## Current assessment

The application has a good foundation: Supabase RPCs, RLS, transactional business flows, useful indexes, and pagination contracts already exist. The main ceiling is read amplification: operational pages often load complete datasets and filter them in JavaScript.

Global constraints for every change:

- Preserve the existing Supabase RPC, RLS, authorization, timezone, currency, and audit contracts.
- Do not add dependencies or replace RPC access with direct writes.
- Do not run `setup.sql` or make changes to a remote Supabase project.
- If a schema change is required, create a new timestamped migration, update the database documentation, and regenerate database types according to the repository workflow.
- Keep all user-facing text in Spanish and technical identifiers/documentation in English.
- Keep the diff narrow. Run lint and the most relevant existing checks, but do not add tests unless the change needs coverage for non-trivial logic.

## 1. Scope Agenda reads by visible date and branch

Priority: highest

### Problem

`app/agenda/data.ts` calls `citas_listar(null, 0)` and `registrosServicioListar(null, 0, null)`, then the client keeps the complete appointment history in memory. The database already has `citas_obtener_agenda`, which accepts a date range and branch.

### Desired change

Make Agenda server-backed by date and branch. The selected calendar date/view should be represented in the URL or another server-readable input. Fetch only the visible date range and the minimum reference data needed to render and edit appointments. Preserve permissions and appointment behavior.

### Acceptance criteria

- Agenda no longer loads all appointments or service records for normal calendar navigation.
- Navigating day, week, or month changes the server query range.
- Branch filtering remains enforced by the database and UI behavior is unchanged.
- The calendar still supports creating, editing, and cancelling appointments.
- No new client-side cache or state-management library is added.

### Prompt

```text
Implement only the Agenda read-scope optimization described in scalable-optimizations.md section 1. First inspect the repository docs, existing Agenda flow, RPC wrappers, and the existing citas_obtener_agenda contract. Make calendar navigation server-backed by date/view/branch, and fetch only the visible appointment range instead of all appointment and service-record history. Preserve Supabase RPC/RLS authorization, the America/Guatemala timezone, appointment mutations, and Spanish UI text. Do not add dependencies, do not change remote Supabase state, and do not refactor unrelated code. If the existing RPC cannot provide the required editing data, make the smallest compatible change and document it. Run lint and relevant existing checks; report changed files and any limitation.
```

## 2. Scope Hojas reads by date, branch, and history page

Priority: highest

### Problem

`app/hojas/data.ts` loads all appointments, customers, pets, and reference data for the date view. It filters records in JavaScript after the RPC returns. Payments are also queried for every returned record, even when only one date is displayed.

### Desired change

Make the normal Hojas view request only the selected date and branch. Keep history pagination server-side. Return only the records and payments needed by the current view while retaining enough reference data for forms.

### Acceptance criteria

- The date view does not fetch the complete appointment or service-record history.
- History continues to use server-side pagination and branch scoping.
- Payments are loaded only for records present in the response.
- Opening, editing, completing, rating, and viewing photos still work.
- The existing authorization and transactional RPC flows are unchanged.

### Prompt

```text
Implement only the Hojas read-scope optimization described in scalable-optimizations.md section 2. Trace app/hojas/page.tsx, app/hojas/data.ts, HojasBrowser, the RPC wrappers, and the SQL contracts first. Make the selected-date view query appointments, service records, and payments by date and branch on the server; keep history paginated on the server. Use existing RPCs where possible and create a new timestamped migration only if a missing read contract makes it necessary. Preserve all service-sheet mutations, RLS, audit behavior, timezone handling, and Spanish UI. Do not add dependencies or change unrelated screens. Run lint and relevant existing checks and report any remaining over-fetching.
```

## 3. Remove or bound the broad `/api/app-data` route

Priority: high

### Problem

`app/api/app-data/route.ts` returns the broad Hojas dataset with reminder logs and has no internal callers. It is an expensive and unnecessarily large API surface.

### Desired change

Search the repository and deployment documentation for consumers. If there are no consumers, remove the route. If it is externally required, replace it with the smallest authenticated, bounded contract needed by that consumer rather than returning the complete application dataset.

### Acceptance criteria

- No unused unbounded application-data endpoint remains.
- An external consumer is not silently broken; any required compatibility is explicit.
- The route never exposes service-role data or unrestricted historical payloads.

### Prompt

```text
Implement only the /api/app-data cleanup described in scalable-optimizations.md section 3. Search the repository and project documentation for consumers of app/api/app-data/route.ts. If there are no consumers, remove the route and its now-unused dependencies. If an external consumer is documented or discoverable, do not break it silently: make the smallest authenticated and bounded contract needed, or stop and report the exact blocker. Preserve Supabase session security, Spanish errors, and provider-neutral deployment. Do not add dependencies or refactor unrelated code. Run lint and report the result.
```

## 4. Load customer loyalty progress only for displayed customers

Priority: high

### Problem

`getClientes` fetches loyalty progress for every active customer on every paginated customer page through `clientes_progreso_fidelidad_listar()`.

### Desired change

Limit loyalty progress to the current customer IDs, or load it only when the customer detail/edit flow needs it. Preserve the existing adjustment and reconciliation behavior.

### Acceptance criteria

- A page of 20 customers does not load progress for the entire customer base.
- Loyalty display values remain correct.
- Manual adjustment and reconciliation continue using their existing protected RPCs.
- No N+1 RPC loop is introduced.

### Prompt

```text
Implement only the customer loyalty read optimization described in scalable-optimizations.md section 4. Inspect getClientes, the customer browser, RPC wrappers, and the SQL contract for clientes_progreso_fidelidad_listar. Make loyalty progress load only for the customers displayed on the current page, preferably through one bounded RPC/read. Preserve existing fidelity adjustment and reconciliation authorization and behavior. Do not add dependencies, do not create an N+1 request loop, and do not change unrelated customer CRUD. If a new RPC or migration is required, follow the repository database workflow and update docs/types. Run lint and relevant existing checks.
```

## 5. Remove the pet-history photo N+1 query

Priority: high

### Problem

`getMascotaHistory` calls `registrosServicioFotosListar` once per historical appointment.

### Desired change

Return a `has_photos` flag in the existing history response, or provide one bulk photo-existence query. Do not load signed URLs for the history list; fetch actual photos only when the user opens a record.

### Acceptance criteria

- Loading a pet history makes a constant number of database calls regardless of appointment count.
- The history still shows whether photos exist.
- Signed URLs remain server-generated and private.
- No photo contents are loaded unnecessarily.

### Prompt

```text
Implement only the pet-history photo N+1 fix described in scalable-optimizations.md section 5. Inspect getMascotaHistory, mascotas_obtener_historial, registrosServicioFotosListar, and the photo display flow. Replace the per-appointment photo RPC loop with a single bulk result or a has_photos field in the history response. Keep signed URL generation server-side and load actual photos only when a record is opened. Preserve RLS, private Storage behavior, and Spanish UI. Use the smallest compatible migration/RPC change if needed; do not refactor unrelated history logic. Run lint and relevant existing checks.
```

## 6. Bound administrative lookup datasets

Priority: medium

### Problem

Packages, coupons, team, and catalog screens call `ListarTodos()` with unlimited limits for datasets that will grow, especially customers and coupons.

### Desired change

Keep small catalogs unbounded only when their size is structurally bounded. For customers, coupons, and other growing entities, use search/select endpoints or server pagination instead of loading every row into a form.

### Acceptance criteria

- Growing entities are not loaded wholesale into client props.
- Select controls still support finding the required customer/service/user.
- Existing admin permissions and inactive-record behavior remain unchanged.
- Small fixed catalogs are not over-engineered with unnecessary pagination.

### Prompt

```text
Implement only the administrative lookup-scope optimization described in scalable-optimizations.md section 6. Inspect the packages, coupons, team, and catalog pages and identify unlimited ListarTodos calls for entities that can grow. Replace only those growing-entity loads with bounded pagination or existing search/select flows. Keep genuinely small catalogs simple. Preserve admin authorization, inactive-record behavior, RPC-first writes, and Spanish UI. Do not add a generic data-fetching abstraction or a new dependency. Run lint and relevant existing checks and report any lookup that intentionally remains unbounded.
```

## 7. Measure search queries before adding indexes

Priority: medium, data-volume dependent

### Problem

Customer and pet search uses `ILIKE '%query%'`. This is acceptable at small scale but becomes a full-scan path as data grows. List RPCs also calculate `COUNT(*)` over the complete filtered set.

### Desired change

Run query plans against representative data first. Only then choose the smallest fix: a trigram index, a search contract change, or an approximate/deferred count. Do not add indexes speculatively.

### Acceptance criteria

- Query-plan evidence is recorded before and after the change.
- Search behavior and authorization remain unchanged.
- Any index is added through a timestamped migration and documented.
- The change does not optimize a query that is not a measured bottleneck.

### Prompt

```text
Implement only the measured search optimization described in scalable-optimizations.md section 7. Inspect clientes_buscar_listar and mascotas_buscar_listar and obtain query-plan evidence using representative data or the available local database workflow. If the plans show a real bottleneck, apply the smallest compatible fix, such as a focused trigram index or a search-contract improvement. If there is no evidence, make no schema change and report the result. Preserve search semantics, RLS, pagination, and Spanish UI. Do not add dependencies, do not run setup.sql, and do not modify a remote database without explicit approval. Update database docs/types if a migration is created.
```

## 8. Clean up duplicate request work after the read paths are scoped

Priority: low

### Problem

The shell and pages independently request the current profile, and several mappers perform repeated `find`/`filter` scans. These are real cleanup opportunities, but they are less important than eliminating unbounded reads.

### Desired change

Only after the previous changes, deduplicate the current-profile lookup per request and replace proven hot-path repeated scans with local `Map` lookups. Keep the code simpler, not more abstract.

### Acceptance criteria

- No speculative caching layer or state-management abstraction is introduced.
- Profile lookup is deduplicated only within a request and does not leak user-specific data across requests.
- Any mapper change preserves output exactly.
- The diff removes complexity or measurable work.

### Prompt

```text
Implement only the small request-work cleanup described in scalable-optimizations.md section 8, and only after checking that sections 1–7 are complete or intentionally deferred. Inspect duplicate current-profile RPC calls and repeated mapper scans. Use the simplest request-safe deduplication and local Map lookups where they are clearly justified. Do not add a cache service, state library, abstraction layer, or dependency. Preserve user isolation, output, authorization, and Spanish UI. Run lint and relevant existing checks; if there is no measurable or obvious benefit, make no change and explain why.
```

## Definition of done

The app is ready for larger operational history when Agenda and Hojas query only the visible scope, growing admin lookups are bounded, history has no N+1 reads, broad unused endpoints are gone, and search/index changes are backed by query-plan evidence. Do not add caching or a new abstraction before those conditions are true.
