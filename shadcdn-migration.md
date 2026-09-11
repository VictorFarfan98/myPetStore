# shadcn/ui Migration Plan

This file uses the requested filename `shadcdn-migration.md`; the library name is **shadcn/ui**.

## Current state

- Next.js App Router with TypeScript.
- Tailwind CSS 3.4.15.
- No Bootstrap; the minimum shadcn/ui foundation is installed for the dashboard.
- Existing reusable UI includes:
  - `components/ui/button.tsx`
  - `components/ui/card.tsx`
  - `components/ui/badge.tsx`
  - `components/ui/table.tsx`
  - `components/ui/data-table.tsx`
  - `components/ui/searchable-select.tsx`
  - `components/general/stat-card.tsx`
  - `components/general/page-header.tsx`
  - `components/general/status-pill.tsx`
- Design tokens and compatibility colors live in `tailwind.config.ts` and `app/globals.css`.
- `pnpm-lock.yaml` is the existing lockfile. Use pnpm for package changes.

## Goal

Reduce repeated Tailwind markup by introducing shadcn/ui components gradually, feature by feature, while preserving:

- Existing Spanish UI text.
- Current visual identity and design tokens.
- Server Components, Server Actions, Supabase RPCs, and route behavior.
- Existing component APIs when they are already shared.
- Accessibility and keyboard behavior.

## Non-goals

- Do not rewrite the app or change the data layer.
- Do not migrate every route in one pass.
- Do not replace `react-big-calendar`.
- Do not introduce a second CSS framework.
- Do not add a component until a feature needs it.
- Do not add a new dependency without asking first.

## Migration order

### Phase 0 — Foundation

- [x] Inspect the current Tailwind, TypeScript path aliases, and existing UI components.
- [x] Initialize the shadcn/ui foundation while preserving the existing Tailwind v3 setup.
- [x] Keep components in `components/ui` and use the existing project conventions.
- [x] Add only the first primitives needed by the dashboard: `button`, `card`, `badge`, and `table`.
- [x] Add the shared `cn` utility used by the foundation components.
- [x] Preserve the current brand colors, typography, focus rings, radius, and shadows.
- [x] Do not remove existing components yet.

### Phase 1 — Dashboard

- [x] Migrate dashboard cards to shadcn `Card` primitives without changing `StatCard`'s public props.
- [x] Migrate dashboard status labels to `Badge` only where it improves consistency.
- [x] Migrate dashboard tables to shadcn table primitives only if the existing `DataTable` behavior is preserved. The dashboard has no route-specific table; the shared `DataTable` already preserves its behavior through `Table` primitives.
- [x] Keep dashboard data loading and server-side orchestration unchanged.
- [x] Remove duplicated styling only after the replacement is visually equivalent.

### Phase 2 — Clients

- [x] Migrate client forms to `Label`, `Input`, `Textarea`, `Button`, and `Card` as needed.
- [x] Preserve native browser validation and existing Spanish validation messages.
- [x] Preserve Server Actions, pending states, error states, and success states.
- [x] Keep customer search behavior unchanged; do not replace `SearchableSelect` unless required.

### Phase 3 — Pets

- [x] Migrate pet forms to the same shared form primitives used by clients.
- [x] Use native `select`, `date`, and `number` inputs unless a shadcn component solves a real usability problem.
- [x] Migrate directory cards, status badges, buttons, and dialogs only where they reduce repetition.
- [x] Preserve photo handling, history loading, pagination, and edit/delete behavior.

### Phase 4 — Remaining features

Migrate only when useful and reuse the primitives already established:

1. Catalogs and services.
2. Branches and team.
3. Agenda.
4. Service sheets and payments.
5. Coupons, packages, emails, audits, and configuration.

### Phase 5 — Shared component consolidation

After the feature routes are migrated, finish the shared components so the application uses shadcn/ui consistently:

- [x] Refactor `components/ui/data-table.tsx` to use shadcn `Table` primitives while preserving its current props, empty state, and responsive layout.
- [x] Replace `SearchableSelect`'s native datalist implementation with a shadcn-style `Combobox` using `Popover` and `Command`, preserving keyboard and accessibility behavior.
- [x] Refactor `StatCard` to use shadcn `Card` primitives without changing its public props.
- [x] Refactor `StatusPill` to use shadcn `Badge` variants without changing status labels or tones.
- [x] Keep `PageHeader` as a focused layout component, but use shadcn primitives for any buttons, badges, or other controls it renders.
- [x] Replace remaining repeated shared UI patterns with the established shadcn primitives.
- [x] Remove obsolete shared styling only after all callers use the replacement.
- [x] Verify all migrated shared components across every route that uses them.

## Definition of done for each feature

- [x] No business logic, Supabase call, RPC contract, route behavior, or permission rule changed.
- [x] Repeated visual patterns use shared UI primitives instead of duplicated markup.
- [x] User-facing text remains Spanish.
- [x] Labels, focus states, keyboard access, disabled states, and error announcements remain accessible.
- [x] Loading, empty, error, and success states still work.
- [x] Existing design tokens remain the source of truth.
- [x] Unused imports and obsolete styles are removed.
- [ ] The feature is visually checked at mobile and desktop widths.

## Final migration definition of done

- [x] All reusable UI components in `components/ui` and `components/general` use shadcn/ui primitives where an equivalent exists.
- [x] `DataTable`, `SearchableSelect`, `StatCard`, `StatusPill`, and shared controls retain their existing public APIs unless a deliberate API change is documented.
- [x] No route still depends on a duplicated pre-shadcn version of a shared component.
- [x] Native HTML remains only where it is required browser behavior or the underlying primitive used by shadcn/ui.

## Prompt 1 — Foundation setup

```text
Read shadcdn-migration.md, AGENTS.md, README.md, package.json, pnpm-lock.yaml, tailwind.config.ts, app/globals.css, and the existing components in components/ui and components/general.

Set up the minimum shadcn/ui foundation for this Next.js App Router project. Use pnpm and preserve the existing Tailwind CSS v3 setup, TypeScript path aliases, design tokens, brand colors, typography, focus styles, and folder conventions.

Add only the primitives needed for the dashboard: button, card, badge, and table. Do not add a component library wrapper, a second CSS framework, speculative components, or unrelated dependencies. Keep the current DataTable, SearchableSelect, StatCard, PageHeader, and StatusPill APIs working.

Do not change Supabase access, Server Actions, route behavior, permissions, or business logic. Show the files you plan to change before editing, then make the smallest working change.
```

## Prompt 2 — Dashboard migration

```text
Read shadcdn-migration.md and AGENTS.md, then inspect the dashboard route, its components, components/ui, components/general, tailwind.config.ts, and app/globals.css before editing.

Migrate only the dashboard presentation to the existing shadcn/ui primitives. Start with Card, Badge, Button, and Table only where they reduce repeated Tailwind markup. Preserve StatCard's public props and preserve all existing data loading, server components, Spanish text, icons, responsive behavior, and accessibility.

Do not refactor unrelated routes. Do not move business logic into presentation components. Do not replace working native HTML controls without a concrete benefit. Keep the current visual identity by mapping shadcn styles to the existing brand tokens instead of introducing a new theme.

After editing, report the changed files, any styling differences, and anything intentionally left for a later feature migration.

Update the relevant checklist items in `shadcdn-migration.md`: mark only verified work as `[x]` and leave incomplete or future work as `[ ]`.
```

## Prompt 3 — Clients migration

```text
Read shadcdn-migration.md and AGENTS.md, then inspect the clients route, its private components, the shared UI primitives, and the already-migrated dashboard components.

Migrate only the clients feature presentation to the established shadcn/ui primitives. Reuse the existing Button, Card, Label, Input, Textarea, Badge, and Table components where appropriate. Do not create feature-specific duplicates of shared primitives.

Preserve every existing Server Action, Supabase RPC call, validation rule, Spanish message, loading state, error state, success state, customer search behavior, and permission boundary. Keep route-private components in app/clientes/_components and shared primitives in components/ui.

Use native controls when they already provide the required behavior. Make the smallest working diff and remove only styles that are genuinely replaced.

Update the relevant checklist items in `shadcdn-migration.md`: mark only verified work as `[x]` and leave incomplete or future work as `[ ]`.
```

## Prompt 4 — Pets migration

```text
Read shadcdn-migration.md and AGENTS.md, then inspect the pets route, its private components, the shared UI primitives, and the completed clients migration.

Migrate only the pets feature presentation to the same shadcn/ui primitives used by the other features. Reuse shared form, card, badge, table, and button components. Do not introduce a new abstraction for a single use.

Preserve pet creation and editing, customer search, native date and number inputs, photo handling, service history loading, pagination, delete behavior, Server Actions, Supabase RPCs, Spanish text, and accessibility. Do not change business logic or data contracts.

Keep route-private types and components in app/mascotas/_components. Keep reusable UI in components/ui. Make the smallest working diff and report any controls intentionally left native.

Update the relevant checklist items in `shadcdn-migration.md`: mark only verified work as `[x]` and leave incomplete or future work as `[ ]`.
```

## Prompt 5 — Feature review

```text
Read shadcdn-migration.md and AGENTS.md. Review only the current feature's shadcn/ui migration against them.

Check for duplicated UI markup, unnecessary new abstractions, accidental business-logic changes, changed Supabase or Server Action behavior, missing Spanish labels/messages, broken responsive layouts, missing focus states, keyboard issues, and unused imports or styles.

Do not rewrite the feature. Report findings by file and line, then make only clearly safe cleanup changes that are directly related to this migration. Leave unrelated improvements for later.

Update the relevant checklist items in `shadcdn-migration.md`: mark only verified review or cleanup work as `[x]` and leave incomplete or future work as `[ ]`.
```

## Prompt 6 — Shared component consolidation

```text
Read shadcdn-migration.md and AGENTS.md. This is the final shared-component consolidation phase after the feature migrations are complete.

Inspect every reusable component in components/ui and components/general, then migrate the shared presentation to shadcn/ui primitives wherever an equivalent exists. At minimum, review DataTable, SearchableSelect, StatCard, PageHeader, and StatusPill.

Refactor DataTable to use shadcn Table primitives while preserving its current props and behavior. Refactor StatCard to use Card and StatusPill to use Badge. Replace SearchableSelect with an accessible shadcn-style Combobox using Popover and Command, preserving keyboard navigation, labeling, selection, empty states, and its existing public API. Keep PageHeader as a layout component but use shadcn primitives for controls it renders.

Do not change Supabase calls, Server Actions, route behavior, permissions, business rules, Spanish text, or public component contracts without documenting the reason. Do not leave duplicate pre-shadcn shared components in use. Keep native HTML only where it is required browser behavior or the underlying primitive used by shadcn/ui.

After editing, search all callers of the shared components, report the changed files, and identify any intentionally retained native behavior.

Update the relevant checklist items in `shadcdn-migration.md`: mark only verified work as `[x]` and leave incomplete or future work as `[ ]`.
```

## Suggested working rule

Migrate one route, review it, and stop. When the next route needs a missing primitive, add that one primitive and continue. After all routes are migrated, run the shared component consolidation phase so the final result uses shadcn/ui consistently.
