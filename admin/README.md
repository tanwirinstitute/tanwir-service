# Tanwir Admin

Internal ops app for Tanwir Institute. Deployed at `admin.tanwir.institute`, reached through the root gateway's subdomain proxy.

## Architecture: UI only, data through the api

Admin never touches Firestore or Squarespace. Every read and write goes through the api service (`../api`, `api.tanwir.institute`):

- **Browser → api directly**, with the signed-in admin's Firebase ID token (`src/lib/tanwirApiClient.ts`). The api verifies the token and `administrators/{uid}` on every call, and allows this origin via CORS (`ADMIN_ORIGINS`).
- **Cached datasets** (students, courses, scholarships, contacts, eventRegistrations): the api keeps each one in Netlify Blobs and patches it on writes. Screens load them with `useAdminDataset` (`src/lib/adminDataClient.ts`) and listen to one Firestore doc, `cacheVersions/admin`, whose per-dataset counter the api bumps after every write or sync. That's the only browser Firestore read: one doc read per change, instead of a full collection read per tab.
- **Admin's server** only handles the login session cookie (Firebase Auth) and two server-rendered pages (`/email`, `/lapsed-plans`). It asks the api with `SYNC_API_TOKEN` (`src/server/tanwirApi.ts`), including the `administrators` check at login.
- **Moved to the api (Dec 2026):** course/contact syncs, lapsed plans, the Email Console backend (audiences, sending, history, retry) and QR links. The sections below still describe how they behave; their code now lives under `../api/src/server`.

## Squarespace course sync

`POST https://api.tanwir.institute/api/sync/courses` (api service) pulls Squarespace orders modified since the last successful run, and for each course line item writes a course record to `students/{email}/courses/{lineItemId}` in Firestore. No account/login is created — Squarespace accounts handle that now, so this is purely enrollment tracking.

- **Course filter**: only `SERVICE` and `PAYWALL_PRODUCT` line items are treated as courses (both have carried real course purchases in production). Everything else (e.g. `PHYSICAL_PRODUCT` merch) is skipped.
- **Events**: some products are one-off events sold the same way as courses. They're kept out of students' courses and written to `eventRegistrations/{lineItemId}` instead (shown on `/events`). An event product must carry the **`events` product tag** in Squarespace — the "Events" store category alone isn't enough, since no Squarespace API exposes categories — and the API key needs the **Products** read permission (the sync fails loudly without it). Events from before tagging ("Commemoration of the Battle of Badr", "Annual Arafat Program") are matched by name via `LEGACY_EVENT_PRODUCT_NAMES` (`src/server/eventRegistrations.ts`), since Squarespace recreates at least the Arafat product as a new `productId` every year.
- **Payment plans**: confirmed against live data (Aug 2026) that a payment-plan installment is a brand-new *order* (new `orderId`, new `orderNumber`) that reuses the *same* `lineItemId` as the original purchase — it's not one order getting re-modified. Course docs are keyed by `lineItemId` alone (not `orderId_lineItemId`), so every installment of the same enrollment collapses to one record. Orders are processed oldest-first so that record's `purchasedOn`/`orderNumber` reflect the original enrollment, not whichever installment happened to sync first.
- **Sync window**: the last successful run's cutoff is stored in `syncState/squarespaceOrders`, with a 5-minute overlap buffer on the next run to cover clock skew. First run defaults to a 24-hour lookback. The cursor only advances if the run had zero per-order errors, so a partial failure gets retried rather than silently skipped. Pass `{"since": "<ISO timestamp>"}` in the POST body to backfill from a specific point instead of the persisted cursor (the cursor still advances to now on success).
- **Student identity**: keyed by the order's `customerEmail` (lowercased/trimmed). Name/phone come from `billingAddress`, which is present on every order. Per-course checkout answers (which vary by product and aren't worth modeling rigidly) are stored generically under each course's `formResponses`/`variantOptions` rather than parsed into fixed fields.
- **Semester/academic year**: `src/server/academicTerm.ts` (`deriveTerm`), computed together rather than independently. Semester is parsed from the product name when it states one ("Fall Session", "(Spring)", "2026 | Summer | ...", "Full Year"); some products (e.g. "Associates Program", "Prophetic Guidance") don't state a term in the name at all and instead carry it in the "Plan" variant option ("Full Year", "Fall Semester", ...), checked next; only then does it fall back to purchase month. Registration cycle: **Fall = Jul-Sep, Spring = Oct-Feb, Summer = Mar-Jun**, and the whole Jul(Y)-Jun(Y+1) cycle shares one academic-year label `"Y-(Y+1)"` (Fall starts the year). When the semester comes from the name/Plan rather than the date, the purchase month alone can't be trusted to pick the year — registration opens well before a term starts, so e.g. a "Fall"-named course bought that preceding Summer is still *next* Fall, not whatever cycle Summer's date would suggest. That case snaps to whichever cycle's semester "sits closest" to the purchase date. "Full Year" is the exception: since it can legitimately be paid off (e.g. via a payment plan) across the *entire* cycle — confirmed against a real 8-month installment plan running Sep(Y) through Apr(Y+1) — it uses the plain month math instead of nearest-cycle snapping, so late installments don't get misfiled into the next cycle.

### Setup

1. Install dependencies: `npm install`
2. Create a `.env` with:
   - `FIREBASE_SERVICE_ACCOUNT_BASE64` — the `tanwir-students` Firebase project (Auth only)
   - `TANWIR_API_URL` / `NEXT_PUBLIC_TANWIR_API_URL` — the api service (see `.env.example`)
   - `SYNC_API_TOKEN` — must match the api's `SYNC_API_TOKEN`
   - `NEXT_PUBLIC_FIREBASE_API_KEY` / `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` / `NEXT_PUBLIC_FIREBASE_PROJECT_ID` — the `tanwir-students` Firebase Web app config (public, get via `firebase apps:sdkconfig WEB <appId> --project tanwir-students`)
3. `npm run dev` (runs on port 3003)

Trigger a sync manually with:

```bash
curl -X POST http://localhost:3005/api/sync/courses \
  -H "Authorization: Bearer $SYNC_API_TOKEN"
```

In production, a GitHub Actions cron (`.github/workflows/sync-courses.yml`, repo root) calls `https://api.tanwir.institute/api/sync/courses` every 30 minutes. It needs a `SYNC_API_TOKEN` **repository secret** set in GitHub (Settings > Secrets and variables > Actions) matching the deployed app's env var. The workflow can also be run manually from the Actions tab, with an optional `since` timestamp for backfills.

## Admin dashboard

`/dashboard?token=<ADMIN_TOKEN>` — live student/course list with search, and a per-course "mark materials picked up" toggle. No login screen: the URL token is validated server-side (`src/server/adminAuth.ts`, a fail-closed-404 pattern), which mints a Firebase custom token (`src/server/customToken.ts`) carrying an `admin` claim. The dashboard client signs in with that token and opens live Firestore listeners (`onSnapshot`) on `students` and a `courses` collection group, so changes — a new signup from the sync job, another admin marking a pickup — appear immediately without a refresh.

There's no per-admin identity (everyone shares the one dashboard link), so "picked up" only records *that* it happened and *when* (`materialsPickedUpAt`), not *who* marked it.

Firestore access for the dashboard is governed by `../firestore.rules` (repo root — Firestore rules are project-wide, not per-app) and deployed with `firebase deploy --only firestore:rules --project tanwir-students`. It only grants the `admin`-claim custom token read/write on `students` and `students/*/courses`; everything else is denied by default. `firebase-admin` (used by the sync job and everywhere else server-side) bypasses these rules entirely — they only matter for this dashboard's direct client access.

### Fall/Spring sessions

Prophetic Guidance, Taqwa for Teens, and Advanced Studies sell a single "Full Year" product that actually spans two sessions with separate class meetings and separate materials (alongside a Fall-only option, and eventually a Spring-only one for latecomers). `src/lib/courseSessions.ts` expands a "Full Year" enrollment in one of those three programs into both a Fall and a Spring session at read time — it never touches the stored course record, which still has one purchase = one Firestore doc. The dashboard's course-detail table shows this as two independent rows (one per session) instead of one opaque "Full Year" row; the attendance export uses the same expansion, so a Full Year student lands on both sessions' rosters.

Materials pickup is tracked **per session**, not per course doc — `materialsPickup: { [semester]: { pickedUp, pickedUpAt } }` on the course record (`getSessionPickup`/`courseSessionEntries` in `src/lib/courseSessions.ts`), superseding the older flat `materialsPickedUp`/`materialsPickedUpAt` pair. This is what keeps Fall and Spring pickup independent for a Full Year student: marking Fall materials picked up in the fall doesn't also mark Spring done, so when spring registration/pickup comes around those students correctly show up under "Needs pickup" again for their Spring session specifically. Old course docs written before this split still carry the flat fields; `getSessionPickup` reads those as a fallback, but only for a course's first (chronologically earliest) session — a legacy "picked up" flag on a Full Year course carries forward to Fall only, never to Spring. Every toggle from the dashboard writes the new per-session field regardless of whether the course is split, so the flat fields are read-only going forward.

### Registered names vs. the purchasing account

Starting the 2026-2027 cycle, Taqwa for Teens' checkout asks "Enter Names Below" so a parent can register more than one child in a single purchase — the account on the course record (name/email/phone) is the parent, not necessarily who's actually attending. `src/lib/enrolleeNames.ts` parses that answer into individual names (real data: separated by a line break, or occasionally "and" inline — never a comma). The dashboard shows it as a "For: "/"Registered: " line under the course name whenever present; the attendance export expands it into one roster row per named child (still carrying the parent's email/phone/gender/student type, since checkout only captured those once), falling back to the purchaser's own name for courses with no such answer.

### Attendance export

**Export attendance** (dashboard header) downloads an `.xlsx` workbook of exactly what's currently on screen — it follows the search box and every filter, so narrow to what you want first. One tab per (course, session, academic year): course names are the term-stripped but *not* program-rolled-up form (`normalizeCourseName` — so e.g. "Foundations Year 1" and "The Journey" get separate tabs, unlike the Course filter's dropdown, which groups a whole program together), each listing Name/Email/Phone/Gender/Student Type. Built entirely client-side (`src/app/dashboard/exportAttendance.ts`, via [`exceljs`](https://www.npmjs.com/package/exceljs) code-split into its own chunk) from the data the live Firestore listeners already loaded — no server round trip.

## Email Console

`/email` — compose a rich-text message, pick an audience (all students, or a course/term), preview the exact recipient list, send a test to yourself, then blast. Sends go out through the emailer service (`../emailer`, `POST /api/send-blast-email`) one Gmail message per recipient, chunked into batches of 25 by the client.

Every blast is logged to the `emailSends` Firestore collection (written and read only server-side via `firebase-admin` in `src/server/emailHistory.ts` — no `firestore.rules` entry needed, the project-wide default deny covers it). The **History** tab lists recent sends with per-send delivered/failed counts; when Gmail rejected some recipients (intermittent 403s under rate/quota pressure), each failure shows the reason and a **Retry failed** button re-sends the same content to just those recipients (`POST /api/email/retry`), recording the attempt as its own history entry linked back via `retryOf`. Retrying is safe to repeat — it only ever targets the recipients still marked failed.

## QR Codes

`/qr` — generate branded, **dynamic** QR codes: green-dot styling with the Tanwir logo in the middle, downloadable as SVG (print) or PNG. Each code encodes a permanent short link (`https://admin.tanwir.institute/qr/<slug>`) rather than the destination itself; the public, unauthenticated route `/qr/[slug]` resolves the slug in Firestore on every scan and 302-redirects (with `Cache-Control: no-store`, so retargeting takes effect immediately). Admins can repoint a code's destination any time from the console without reprinting anything. Scans of unknown/deleted slugs fall back to `https://tanwir.institute`.

Links live in the `qrLinks` Firestore collection (doc id = slug), written and read only server-side via `firebase-admin` in `src/server/qrLinks.ts` — no `firestore.rules` entry needed, the project-wide default deny covers it. Slugs are auto-generated (7 chars, unambiguous alphabet) or custom (`[a-z0-9-]`, a few route-shadowing names reserved), immutable once created, and each doc tracks `scanCount`/`lastScannedAt`. Destinations are validated to absolute http(s) URLs at write time so the redirect never forwards anywhere else.

The QR rendering (`src/app/qr/tanwirQr.ts`) is a hand-rolled SVG on top of the `qrcode` encoder: error correction forced to H, round dots at 80% of the module pitch, rounded finder eyes, full 4-module quiet zone, and a centered logo badge knocking out ~9% of the modules — verified decodable with ZXing from 200px rasters up, logo included. Codes are generated client-side; downloads embed the logo as a data URI so the files are self-contained. Set `NEXT_PUBLIC_QR_ORIGIN` to change the host baked into new codes (defaults to wherever the console is browsed).

## Telemetry

**Backend**: OpenTelemetry in `src/instrumentation.ts` (traces via [`@vercel/otel`](https://www.npmjs.com/package/@vercel/otel)) + `src/lib/telemetry.ts` (metrics), exported to **New Relic** by `packages/shared/src/otel.ts`.

```
NEW_RELIC_LICENSE_KEY=
NEW_RELIC_OTLP_ENDPOINT=https://otlp.nr-data.net
OTEL_DEPLOYMENT_ENVIRONMENT=production
```

- `NEW_RELIC_LICENSE_KEY`: a New Relic **ingest (license) key** (New Relic → API keys). Telemetry is a no-op while it is blank.
- `NEW_RELIC_OTLP_ENDPOINT`: optional. Defaults to the US endpoint; EU accounts use `https://otlp.eu01.nr-data.net`.
- `OTEL_DEPLOYMENT_ENVIRONMENT`: optional; defaults to `NODE_ENV`.

The key is sent as the `api-key` header over OTLP/HTTP (protobuf, gzip), metrics use delta temporality, and attribute values are capped at New Relic's 4095-character limit. Setting the standard `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_EXPORTER_OTLP_HEADERS` directly takes precedence.

Custom metrics: `admin.login` (counter, tag `outcome`). The sync and Email Console metrics (`admin.course_sync.*`, `admin.contact_sync.*`, `admin.email.blast_batch`) live in the api service and report under `tanwir-api`.

**Frontend (RUM)**: the [New Relic Browser agent](https://docs.newrelic.com/docs/browser/browser-monitoring/installation/install-browser-monitoring-agent/) (`@newrelic/browser-agent`) starts in `src/instrumentation-client.ts`: page loads, Core Web Vitals, JS errors, AJAX, sessions and soft (client-side) navigations. The signed-in admin is attached with `setUserId` on login and cleared on every sign-out path via `src/lib/browserMonitoring.ts`. No-op until both values are set.

```
NEXT_PUBLIC_NEW_RELIC_BROWSER_LICENSE_KEY=
NEXT_PUBLIC_NEW_RELIC_APPLICATION_ID=
NEXT_PUBLIC_NEW_RELIC_ACCOUNT_ID=
NEXT_PUBLIC_NEW_RELIC_TRUST_KEY=
NEXT_PUBLIC_NEW_RELIC_BEACON=
```

Create a Browser app in New Relic (copy/paste install method) and copy from the generated snippet: `licenseKey` (the browser key, not the ingest key), `applicationID`, `accountID` and `trustKey` (defaults to the account ID). Don't paste the snippet itself; the npm agent replaces it, and `src/instrumentation-client.ts` mirrors its `NREUM.init` settings (distributed tracing, `capture_measures`, no AJAX payload capture). `NEXT_PUBLIC_NEW_RELIC_BEACON` is only needed for EU accounts (`bam.eu01.nr-data.net`). `NEXT_PUBLIC_APP_VERSION`, if set, is reported as the release.

> **Netlify note:** these apps run as serverless functions that freeze between requests, so under very low traffic a tail of backend spans/metrics can be delayed or dropped on flush. The browser agent is unaffected.
