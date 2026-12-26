# Tanwir API

Internal APIs for Tanwir Institute. Deployed at `api.tanwir.institute`, reached through the root gateway's subdomain proxy.

## Admin data, syncs, Email Console, QR links

This service owns every Firestore and Squarespace call for the admin dashboard (`../admin`, which is UI only). Two kinds of caller:

- **Service** — `Authorization: Bearer $SYNC_API_TOKEN` (GitHub cron, admin's server).
- **Signed-in admin** — `Authorization: Bearer <Firebase ID token>` straight from the admin browser; verified and checked against `administrators/{uid}` (cached 5 min per instance) in `src/lib/auth.ts`. CORS for the admin origin is in `src/proxy.ts` (`ADMIN_ORIGINS`).

| Endpoint | Caller | What |
|---|---|---|
| `GET /api/admin-data/{dataset}` | either | Cached students / courses / scholarships / contacts / eventRegistrations (`src/lib/adminData.ts`, Netlify Blobs) |
| `POST /api/admin-data/courses/pickup` | either | Toggle one session's materials pickup |
| `PATCH /api/admin-data/scholarships/{id}` | admin | Save changed scholarship fields |
| `POST /api/admin-data/reload` | service | Reload datasets from Firestore |
| `POST /api/sync/courses`, `POST /api/sync/contacts` | service | Squarespace course sync (cron), contact warehouse sync |
| `GET /api/lapsed-plans` | either | Missed payment-plan installments (live from Squarespace) |
| `GET /api/email/catalog`, `POST /api/email/{recipients,send-test,send-blast,retry}`, `GET/POST /api/email/history` | admin (catalog: either) | Email Console backend |
| `GET/POST /api/qr-codes`, `PATCH/DELETE /api/qr-codes/{slug}` | admin | QR link management |
| `GET /api/qr-codes/{slug}/resolve` | service | Scan-time lookup for admin's public `/qr/{slug}` redirect |
| `GET /api/auth/authorized/{uid}` | service | Admin login allow-list check |

Cached datasets are one JSON blob each, loaded from Firestore on a miss. Writes re-read only the changed doc and swap it in (conditional on the blob's etag, so concurrent saves can't drop each other), then bump that dataset's counter in `cacheVersions/admin`. Open admin tabs listen to that one doc and refetch. Syncs reload only the datasets they changed.

## Squarespace discount codes

`POST /api/discount-codes` generates a code and creates a matching live, redeemable promo code via Squarespace's Commerce Discounts API (site-wide, percentage-off, one use per customer). It applies to subscription products and every payment-plan installment by default (`subscriptionOptions`/`paymentPlanOptions` both `ALL_PAYMENTS`), not just one-time, full-price checkouts — a financial aid award shouldn't only cover the first installment.

Request body:

```json
{
  "programCode": "YP",
  "discountPercentage": 75,
  "type": "FAID",
  "name": "Financial Aid 75% - Young Professionals",
  "validDays": 14,
  "maxUsesAllowed": 1
}
```

- `programCode` (required) — 2-6 uppercase letters/digits identifying the program (e.g. `YP`). Callers own this mapping; this service doesn't maintain a program list.
- `discountPercentage` (required) — one of `25`, `50`, `75`, `100` (same set emailer's `send-financial-aid-email` validates against).
- `type` (optional, default `FAID`) — 2-6 uppercase letters/digits; the award-type prefix.
- `name` (optional) — display name shown in the Squarespace dashboard. Defaults to `"{type} {discountPercentage}% - {programCode}"`.
- `validDays` (optional, default `14`) — days until the discount expires, matching the "expires in 14 days" copy in the financial aid email.
- `maxUsesAllowed` (optional) — if set, caps total site-wide redemptions (in addition to the one-per-customer limit that's always applied).

Response:

```json
{
  "success": true,
  "code": "FAID-YP-75-26-2B3E",
  "discount": { "id": "...", "name": "...", "status": "ACTIVE", "...": "..." }
}
```

### Code format

`{TYPE}-{PROGRAM}-{PERCENT}-{YEAR}-{SUFFIX}`, e.g. `FAID-YP-75-26-2B3E`:

- `TYPE` — award type (`FAID` = financial aid).
- `PROGRAM` — the `programCode` from the request.
- `PERCENT` — `discountPercentage`.
- `YEAR` — current 2-digit year.
- `SUFFIX` — random 4-char alphanumeric, so repeat codes for the same type/program/percentage/year don't collide (Squarespace rejects duplicate promo codes; the endpoint retries with a fresh suffix on that specific conflict).

## Setup

1. Install dependencies: `npm install`
2. Create a `.env` with:
   - `SQUARESPACE_API_KEY` — Settings > Advanced > API Keys, needs **Discounts** read/write plus **Orders**, **Profiles** and **Products** read (one key for discount codes, the course/contact syncs and lapsed plans)
   - `SQUARESPACE_API_URL` — defaults to `https://api.squarespace.com`
   - `SQUARESPACE_USER_AGENT` — sent as the required `User-Agent` header on Squarespace API calls
   - `SYNC_API_TOKEN` — shared secret required on every endpoint; must match `SYNC_API_TOKEN` in `admin/.env`
3. `npm run dev` (runs on port 3005)

```bash
curl -X POST http://localhost:3005/api/discount-codes \
  -H "Authorization: Bearer $SYNC_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"programCode": "YP", "discountPercentage": 75}'
```

## Telemetry

OpenTelemetry in `src/instrumentation.ts` (traces via [`@vercel/otel`](https://www.npmjs.com/package/@vercel/otel)) + `src/lib/telemetry.ts` (metrics), exported to **New Relic** by `packages/shared/src/otel.ts`. Traces cover route handlers and outbound `fetch` (the Squarespace Discounts API).

Add to `.env`:

```
NEW_RELIC_LICENSE_KEY=
NEW_RELIC_OTLP_ENDPOINT=https://otlp.nr-data.net
OTEL_DEPLOYMENT_ENVIRONMENT=production
```

- `NEW_RELIC_LICENSE_KEY`: a New Relic **ingest (license) key** (New Relic → API keys). Telemetry is a no-op while it is blank.
- `NEW_RELIC_OTLP_ENDPOINT`: optional. Defaults to the US endpoint; EU accounts use `https://otlp.eu01.nr-data.net`.
- `OTEL_DEPLOYMENT_ENVIRONMENT`: optional; defaults to `NODE_ENV`.

The key is sent as the `api-key` header over OTLP/HTTP (protobuf, gzip), metrics use delta temporality, and attribute values are capped at New Relic's 4095-character limit. Setting the standard `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_EXPORTER_OTLP_HEADERS` directly takes precedence.

Custom metric: `api.discount_code.create` — counter per `POST /api/discount-codes`, tagged `outcome` (`created` / `rejected` = Squarespace 4xx / `error`).

> **Netlify note:** serverless functions freeze between requests, so under very low traffic a tail of spans/metrics can be delayed or dropped on flush.

## API docs

Swagger UI is served at `/docs` (reads the spec from `/openapi.json`).

## Endpoints

- `POST /api/discount-codes` — see above. Requires `Authorization: Bearer <SYNC_API_TOKEN>`.
- `GET /api/health` — `{ status: "ok" }`. Open.
