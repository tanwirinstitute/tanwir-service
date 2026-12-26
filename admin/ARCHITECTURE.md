# Admin app architecture

Every feature is split into a **UI layer** and a **function layer**. Code that is specific to one
feature lives in that feature's folder; code that two or more features use moves to a shared location.

## Feature folder layout

```
app/contacts/
  page.tsx                  Route only (server): session gate + metadata, renders <ContactsClient />
  ContactsClient.tsx        UI root ("use client"): calls the feature hook, composes components
  _components/              UI layer — pieces used only by this feature
    ContactRow.tsx
    ContactFilters.tsx
  _lib/                     Function layer — logic used only by this feature
    useContacts.ts          React glue: datasets, URL params, actions → returns a view model
    contacts.ts             Pure functions: filter, sort, derive, build payloads (no React)
```

`_components` and `_lib` are Next.js private folders (the `_` prefix keeps them out of routing).
Small features may skip a folder they don't need, but the layering rules still apply.

## Layer rules

| Layer | Contains | Must not contain |
|---|---|---|
| `page.tsx` | `verifySession()` gate, `metadata`, one client component | UI, data shaping |
| `<Feature>Client.tsx` | One `use<Feature>()` call, loading/error gate, layout via `PageShell` + `_components` | `fetch`/`apiRequest`, filtering/sorting/grouping logic, more than a couple of `useState` |
| `_components/*.tsx` | Props in → JSX out. Event handlers call callbacks from props | Data fetching, business rules, store access |
| `_lib/use<Feature>.ts` | Hooks: `useAdminDataset`, `useUrlParam`, `useMemo` over pure functions, action callbacks | JSX |
| `_lib/<feature>.ts` | Pure, typed, testable functions | React imports, `fetch`, `window` |

Guidelines:

- **Derive, don't store.** Anything computable from data + filters is a `useMemo` over a pure function, never `useState` + `useEffect`.
- **Filters, search and tabs live in the URL** via `useUrlParam` / `useUrlFlag` (`lib/useUrlState.ts`), not `useState`.
- **Multi-step flows** (confirm → send → done) are one state machine (`useReducer` or a discriminated-union state), not several booleans.
- **No `useEffect`** except subscriptions to browser APIs (keyboard, `beforeunload`, timers). Data loading goes through the external stores (`adminDataClient`, `listStore`).
- **No comments** of any kind (line, block, JSDoc, JSX, CSS). Make intent clear through names, small functions and types instead.
- Keep functions short and single-purpose; if a handler validates, transforms *and* saves, split the first two into `_lib/<feature>.ts`.

## Where shared code goes

| Used by | Location | Examples |
|---|---|---|
| One feature | `app/<feature>/_components`, `app/<feature>/_lib` | `ContactRow`, `filterContacts` |
| 2+ admin features, UI | `src/components/ui` (base controls), `src/components/page` (page frame) | `Button`, `Select`, `PageShell`, `PageSkeleton` |
| 2+ admin features, logic | `src/lib` | `format.ts`, `people.ts`, `csv.ts`, `collections.ts`, `useUrlState.ts` |
| 2+ apps (admin/api/emailer) | `packages/shared/src` | record types, email batching, rate limits |

Promote code the moment a second feature needs it — never copy it. Don't promote speculatively: a helper with one user stays in its feature's `_lib`.

## Shared building blocks

- **UI kit** `@/components/ui` — `Button`, `IconButton`, `Select`, `Field`, `TextInput`, `TextArea`, `SearchInput`, `SegmentedControl`, `Stack`/`FormStack`, `Alert`, `Label`, `Hint`, `Loading`, `FilterBar`, `TableCard`, `Table`, `EmptyState`, `ErrorState`, `StatGrid`, `StatCard`, icons. `className` on kit components is for layout only.
- **Page frame** `@/components/page` — `PageShell` (header + sign out), `PageSkeleton`, `PageError`.
- **Formatting** `@/lib/format` (`formatDate`, `formatDateTime`, `formatMoney`, `toDateInputValue`), `@/lib/people` (`displayName`, `initials`, `normalizeEmail`).
- **Data helpers** `@/lib/collections` (`groupBy`, `uniqueSorted`, `matchesQuery`), `@/lib/csv` (`downloadCsv`), `@/lib/download` (`downloadBlob`, `fileSlug`).
- **Session/data** `@/lib/adminSession` (`useAdminSession`, `endSession`), `@/lib/adminDataClient` (`useAdminDataset`, `datasetStatus` for the loading/error gate).
- **React-free data helpers** `@/lib/adminDataShared` (`wire`, `AdminDataError`, `isAuthFailure`, `datasetStatus`) — import these from pure `_lib/<feature>.ts` files instead of the client module.
- **API** `@/lib/tanwirApiClient` (`apiRequest`, `emptyResponseSchema`); keep each feature's endpoints as typed functions in `_lib/<feature>Api.ts`.
- **External stores** `@/lib/listStore` (lists with polling), `@/lib/mountedResource` (`createMountedResource` + `useMountedResource`).
- **URL state** `@/lib/useUrlState` (`useUrlParam`, `useUrlFlag`).
