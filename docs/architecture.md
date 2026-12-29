# Collection Archive: Architecture

Status: all planned phases (0 to 8) are done. Operations: [deployment](deployment.md), [security](security.md).

Schema: [prisma/schema.prisma](../prisma/schema.prisma). Rules Prisma cannot express (triggers, checks, partial indexes, the valuation function) are in the [core migration](../prisma/migrations/20261224010000_core_schema/migration.sql).

## 1. System

```
Browser -> Caddy (HTTPS)
             /*      -> Next.js (client)
             /api/*  -> Express (server) -> PostgreSQL, image storage, Redis
Worker (BullMQ) -> Redis, PostgreSQL, image storage
```

| Folder | Contents |
|---|---|
| `client/` | Next.js App Router, JavaScript, Tailwind 4, Recharts |
| `server/` | Express 5 API |
| `worker/` | BullMQ processors |
| `shared/` | Database client, money conversion, storage adapter, queue and cache names |
| `prisma/` | Schema, migrations, seed |
| `infrastructure/` | Docker, proxy, scripts |

- npm workspaces. One origin for client and API (Caddy in production, a Next.js rewrite in development).
- Node 24. Prisma **7.10.1, pinned**, with the `prisma-client-js` generator (deprecated, so a later upgrade needs work), `@prisma/adapter-pg` and `prisma.config.mjs`.
- Sessions in PostgreSQL with an HttpOnly cookie, `argon2id`, `zod`, `pino`, `helmet`, `express-rate-limit`, Vitest, Supertest.
- Development: Compose project `c-tracker-dev`, PostgreSQL on port 5434 and Redis on 6380. These avoid other local databases, including the `collection-archive-dev` Compose project.

## 2. Data decisions

- One `CollectionItem` per physical copy. Duplicates have their own images, purchases, condition and market observations.
- `groupId` is required and `memberId` is nullable. Group and unit photocards have no member; `unitId` can point to a sub-unit.
- Items are soft-deleted; purchases and observations are voided. Editing an item never changes its purchases.
- Database triggers keep an item's or wishlist entry's group with its owner, and member and era within that group. A member or era in use cannot be deleted. Moving a member or era to another group is not allowed by the API.
- Business dates are `DATE`. "Today" is computed in `APP_TIMEZONE` (default `Asia/Jakarta`).

## 3. Multi-currency

Base currency is IDR. Every amount stores:

| Field | Meaning |
|---|---|
| amount, currency | What was actually charged or observed (ISO 4217) |
| fxRate | IDR for 1 unit of that currency |
| fxBasis | `RATE` (you typed the rate) or `IDR_PAID` (you typed the rupiah total, rate derived) |
| amountIdr | Stored result, never recalculated from current rates |

- `IDR_PAID` matches card and proxy statements, where the rupiah figure is the true one. It requires an amount above zero.
- Rates are entered by hand. The form may suggest your last rate for that currency, labelled with its date, and you confirm it.
- A record changes only when you edit it.
- A purchase has one or more cost lines (item, shipping, other), each with its own currency. A KRW card with IDR shipping is one purchase.
- KRW and JPY amounts must be whole numbers.
- The wishlist target price uses the same fields, but only with a typed rate (`RATE`), since nothing has been paid.
- Conversion is in `shared/src/money.js`, in integer arithmetic with half-up rounding to 2 decimals, matching PostgreSQL. The API and the form preview both use it.

### Purchases and wishlist

- A purchase has exactly one item line and up to nine shipping or other lines, and is not dated in the future.
- Editing rewrites cost lines only when new ones are sent. A voided purchase stays listed and cannot be edited or restored.
- Moving a wish into the collection is one transaction: claim the wish, create the item, record the optional purchase. A second attempt gets 409.
- An acquired wish cannot be edited. Deleting it leaves the item.
- Wish photos (up to 12, with the same roles as item photos) are not copied to the item. Deleting a wish deletes them.

**Acquisition cost** = sum of `amountIdr` over all cost lines of an item's non-voided purchases. No purchase means unknown cost. A gift is a purchase of 0.

### Authentication

- Accounts are created with `npm run user:create`. Sign-up is also open at `/register` (owner decision, 2026-12-26): each account sees only its own data, and attempts are limited per address.
- A session is a random token in an HttpOnly, SameSite=Lax cookie (`__Host-` and Secure in production), valid for 30 days. The database stores only its SHA-256 hash.
- State-changing requests must carry our own `Origin`.
- Google sign-in (optional, needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`): authorization code with PKCE through `arctic`, then the same session cookie. `AuthAccount` stores Google's user id; accounts made this way have no password. An email that already has a password account is connected only after signing in with that password, because sign-up does not verify emails.
- Ten failed sign-ins per 15 minutes per address. The counter is in memory, so it resets on restart.
- Behind Caddy, set `TRUST_PROXY=1`.

### Shared catalog

- Groups, members and eras are shared by every account. Items, wishlist entries, photos, purchases, observations and notes stay private.
- Any account may add. Only the account that added an entry may rename or delete it (`createdById`), and no response says who that was.
- A name is unique ignoring capitals and spacing: groups overall, members and eras within their group. Indexes on `catalog_key(name)` enforce it.
- An entry can be deleted only when nothing points at it. All foreign keys into the catalog are `RESTRICT`.
- `CatalogMerge` and `CatalogMergeRef` record what the migration merged.

### Images

- Multer holds one upload in memory (10 MB limit). Sharp checks the real format (JPEG, PNG, WebP; 40 megapixel limit) and writes three WebP sizes without metadata. HEIC is not supported.
- Files live in `STORAGE_DIR` under random names, behind a `write`/`read`/`remove` adapter in `shared/`. The API serves them only to their owner.
- Photocards take `FRONT` and `BACK` only (extra photos added earlier are kept); everything else `MAIN` and `ADDITIONAL`. Changing category converts the roles. An item holds up to 12 images.
- Removing an item is a soft delete, so its files stay.

## 4. Valuation

Sales and `ACTIVE` listings both count, one listing per URL (its latest sighting). A listing that was sold or removed does not; a sold one counts through its sale. `POST /observations/:id/sold` marks the listing sold and records the sale with the price and date given.

The value is the median `priceIdr` of the chosen prices:

| Prices available | Confidence |
|---|---|
| 3 or more in the last 90 days | `GOOD` |
| 1 or 2 in the last 90 days | `LOW` |
| None in 90 days, some 91 to 180 days old | `STALE` |
| None in 180 days | No value: "Not enough price data" |

- Implemented once, as the SQL function `item_valuation(user, as_of)`. Dashboard, sorting, filtering and value-over-time all use it.
- Profit or loss covers only items with both a cost and a value, and states the coverage. Percentage is omitted when cost is 0.
- The item page compares what was paid with that same value, so it agrees with the dashboard. Recording a sale closes the listings at the same URL.
- The UI calls a `SALE` "Sold" and a `LISTING` "On sale".
- **Asking price reference** is separate: count, median, minimum and maximum of `ACTIVE` listings in the last 90 days, one per listing URL (latest). It is shown for reference only.
- Value over time applies the function at each month end to items acquired by then. Backdated entries change past points.
- Price increase and decrease compare the first and last monthly price medians in the selected range, and need two different months.
- Monthly statistics (average, median, minimum, maximum, count) are always split into sales and listings. A listing URL seen more than once in a month counts once, using the latest sighting.

### Market observations

- Entered by hand. `record()` in `server/src/services/observation.service.js` is the single way in; a future importer would validate with the same schema and call it.
- Price takes a typed exchange rate only (`RATE`). The type is fixed once recorded, a sale is always `SOLD`, and links must be `http` or `https`.
- Voided observations stay listed and count nowhere. They cannot be edited or restored.
- Chart colours `#3b6ea5` (sales) and `#c4664f` (listings) are stronger steps of navy and coral, checked for colour blindness; dots are also filled or hollow.

### Activity and releases

`activity` (`GROUP`, `UNIT`, `SOLO`) is on items and wishes. Solo work needs a member unless the artist is a soloist or has no members on file. `Era.memberId` marks a member's solo release, so it is listed only for that member; a trigger keeps it inside the group. `mbid` on groups and members records which MusicBrainz artist they are.

## 5. API

Base path `/api/v1`. Route, validator, controller, service. Responses are `{ data, meta }` or `{ error: { code, message, details } }`.

| Module | Endpoints |
|---|---|
| auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/providers`, `GET /auth/google`, `GET /auth/google/callback` |
| items | `GET, POST /items`; `GET, PATCH, DELETE /items/:id` |
| images | `POST /items/:id/images`, `PATCH, DELETE /images/:id`, `GET /images/:id/file?size=thumb\|card\|full` |
| purchases | `GET, POST /items/:id/purchases`, `PATCH /purchases/:id`, `POST /purchases/:id/void` |
| observations | `GET, POST /items/:id/observations`, `PATCH /observations/:id`, `POST /observations/:id/void` |
| market | `GET /items/:id/valuation`, `GET /items/:id/price-stats?from&to&source&type` |
| fx | `GET /fx/last-rate?currency=KRW` |
| wishlist | CRUD, `POST /wishlist/:id/acquire` (one transaction) |
| wishlist images | `POST /wishlist/:id/images`, `DELETE /wishlist-images/:id`, `GET /wishlist-images/:id/file` |
| taxonomy | categories, groups, members, eras |
| lookup | `GET /lookup/artists?q=` (optional `region=kr|cn|th|jp`, matched on the artist's country) and `/lookup/artists/:id`: group and member suggestions from MusicBrainz, one request a second, cached for a day. `/lookup/artists/:id/releases` lists studio releases. Nothing is saved until the user confirms |
| dashboard, reports | read-only, cached |
| health | `/health/live`, `/health/ready` |

Money in requests (decimals are strings, never JSON numbers):

```json
{ "amount": "15000", "currency": "KRW", "fxRate": "11.5" }
{ "amount": "15000", "currency": "KRW", "amountIdr": "172500" }
```

Valuation response:

```json
{
  "data": {
    "valueIdr": "250000.00",
    "basis": "RECORDED_PRICES",
    "confidence": "LOW",
    "sampleSize": 2,
    "newestSaleOn": "2026-12-10",
    "askingReference": { "count": 1, "medianIdr": "900000.00", "averageIdr": "900000.00" },
    "soldReference": { "count": 2, "averageIdr": "250000.00" }
  }
}
```

With too few sales, `valueIdr`, `basis`, `confidence` and `newestSaleOn` are `null` and `sampleSize` is 0.

`GET /items` filters: `q, category, group, member, era, condition, acquiredFrom, acquiredTo, priceMin, priceMax, priceBasis=cost|value, favorite`. Sort: `acquired, cost, name, value`, with unknown values last.

### Caching

- Cached: dashboard, reports, item valuation and price statistics. The item list is not.
- Keys carry a per-user version and, where windows move, the date. Entries expire after 5 minutes.
- Any non-GET request by a signed-in user increments the version before the response is sent.
- Redis down means reading from PostgreSQL. If an increment fails, that user's cache is skipped until it succeeds. That memory is per API process and is lost on restart, so an old entry can survive for up to 5 minutes.
- Changes made outside the API (seed, scripts) show after the expiry.
- Redis runs with `noeviction` for BullMQ.

### Dashboard and reports

- Totals reuse the item list's SQL. Removed items are excluded.
- Value over time counts, at each month end, items with a purchase by then, and sums only those that had a value, so value and paid cover the same items.

## Background jobs

A separate worker process runs one BullMQ queue, `maintenance`. Times are in `APP_TIMEZONE`.

| Job | When | What |
|---|---|---|
| `cleanup-sessions` | hourly | Deletes expired sessions |
| `sweep-files` | 03:30 | Moves image folders with no database record to `trash/<date>/`; deletes trash older than 30 days |

- A failed job gets 5 attempts with exponential backoff from 30 seconds. Outcomes are logged; the last 100 completed and 500 failed jobs are kept.
- The sweep ignores folders changed in the last 24 hours. It refuses, without retrying, if the database lists no images, or if more than 10 folders and over half of all look unused.
- Photos of removed items have database records and are kept.
- A run missed while the worker was off happens when it next starts.
- `npm run jobs -- status` shows schedules and recent failures. `npm run jobs -- run <job> [--dry-run]` runs one directly, without the queue (`--dry-run` for the sweep only).
- To recover a swept file, move it from `trash/<date>/` back to the same path under `STORAGE_DIR`.

## 6. Design system: Retro Pop Collector

Colourful and soft: a flat sky page with solid colour tiles and category colours, no gradients, see-through surfaces without borders, frosted glass on navigation and overlays, coral pill buttons, and little text. Type is Bagel Fat One for titles and big figures only, Nunito for everything else.

| Token | Hex | Use |
|---|---|---|
| sky | `#DCEEFF` | Page background |
| ocean | `#3478A8` | Secondary surfaces: dashboard hero, profile block |
| navy | `#26445F` | Sidebar and headings |
| coral | `#F27676` | Primary actions and accents |
| sun | `#FFC857` | Highlights, badges, active indicators |
| teal | `#55B8A5` | Secondary accents, positive figures |
| blush, sun-soft, teal-soft | `#F8D9DF` `#FFEDBD` `#CDF1E9` | Soft fills. Always solid: see-through yellow over sky turns beige |
| surface, line | `#FFFFFF` `#D3E1ED` | Cards, dividers |
| ink, muted | `#293746` `#778596` | Body text, icons |
| on-coral | `#172B3D` | Text on coral and teal |
| muted-ink, ocean-ink, coral-ink, teal-ink, danger-ink | `#526174` `#27618A` `#B02E3C` `#1B6B5E` `#A82A35` | Small text |
| line-strong | `#6B87A3` | Input borders |

Themes: the table above is the default, `sky`. `client/app/themes.css` overrides the same tokens for `midnight`, `blossom` (Rosewater), `matcha`, `cocoa` (Espresso Club), `wine`, `lemon`, `lavender`, `lagoon` and `graphite`. The choice is made on the Account page and kept in a cookie, per browser. Token names describe the default colour; in other themes read `coral` as the main button, `ocean` as the large secondary surface, `sun` as the highlight. Text on a solid fill uses the matching `on-` token, never a fixed white.

Text rules:
- White on coral is only 2.7:1, so coral buttons and tags use on-coral text.
- The muted grey `#778596` is too light for small text on sky; use muted-ink.
- Gain and loss always show a sign and an arrow as well as colour.
- Category and wish-status colours live in `client/lib/palette.js`; the name is always written too.

Fonts: Bagel Fat One (titles, big figures; one weight), Nunito (everything else). Radius: cards 28px, pill buttons, inputs 12px. Surfaces have no borders; inputs keep an edge so they can be found.

| Component | Behaviour |
|---|---|
| `PageHeader`, `SectionHeading` | Title, an optional count and actions; the same masthead on every page |
| `Select` | The only dropdown: ARIA select-only combobox, keyboard and type-ahead, with a hidden native control for `required` |
| `CategoryTag` | Paper tag with the category colour and name |
| `Icons` | One family of hand-written line icons |
| `FlipCard` | Photocards turn over by tap, sideways drag or keyboard, on the item page and in the collection grid (where the caption opens the item); a plain reverse stands in for a missing side |
| `Money` | IDR first; original amount and rate below in small muted-ink, e.g. "KRW 15,000 at 11.50" |
| `MoneyInput` | Amount and currency; for non-IDR, a rate or rupiah-paid switch with a live preview |
| `ValuationStamp` | `GOOD`, `LOW`, `STALE`, or a "Not enough sales" stamp. Never shows 0 for unknown |
| `AskingPricePanel` | Dashed paper tag headed "Asking prices: reference only, not counted" |
| `PriceHistoryChart` | Sales: solid dots and median line. Listings: hollow dots, can be hidden |

Page compositions: editorial spread for the dashboard; folder-tab filters and a 2:3 photocard grid (optional 9-pocket binder view) for the collection; a photocard that flips by hand, specimen label and purchase ledger for item detail; catalogue-card forms; "wanted" slips for the wishlist. Bottom tab bar on mobile. Motion is disabled under reduced-motion preferences.

## 7. Development log

- **Phase 0:** repository was empty. Draft schema validated with Prisma 7.10.1 and applied to a temporary PostgreSQL 16 database. Spot checks passed for the group trigger, the currency constraint, the single item-price line, and valuation with listings only, stale sales and recent sales. Prisma reported no drift from the hand-written SQL. The `GOOD` tier, wishlist trigger, era trigger and image index were not exercised.
- Open items: `npm audit` showed 4 high findings in Prisma tooling dependencies (including `mysql2`, unused here); recheck in Phase 1.
- **Phase 1:** workspaces, Next.js placeholder page with design tokens and fonts, Express health endpoints, Prisma 7 with a `pg_trgm` migration, Redis connection, minimal worker, development Compose. Lint, build and 7 API tests passed. With the apps running, stopping Redis gave `degraded` (200), stopping PostgreSQL gave `unavailable` (503), and both recovered without restarts.
- Debt: ESLint 9 is end of life, kept because the Next.js lint plugins do not yet support 10. Containers for the apps come in Phase 8.
- **Phase 2:** core schema and rules migrated with no drift; categories inserted by migration. Sign-in, sessions, taxonomy endpoints, account command, demo seed and a sign-in page. 7 unit and 23 database tests passed, covering all valuation tiers and the group triggers. Sign-in, wrong password, reload and sign-out checked in headless Chrome.
- Debt: taxonomy lists are not paginated (they stay small). No password change or reset yet; it would be a command-line script.
- **Phase 3:** item CRUD with search, filters, sorting and pagination; image upload and serving; app navigation, gallery, item page and add/edit form. Item list and detail share one SQL query, so cost and value match. 11 unit and 38 database tests passed. A headless Chrome walkthrough covered filing, flipping, editing, an 8 MB upload, filtering, removal and a 390px-wide layout.
- Deferred or missing: binder view; stepped mobile form; restoring removed items; renaming or deleting groups, members and eras in the interface (the API can); cleanup of unused image files (Phase 7). Cost, date and value filters have no data to work on until Phases 4 and 5.
- **Phase 4:** purchase ledger with multi-currency cost lines and voiding; wishlist with target price, reference images and move-to-collection. No schema change. 24 unit and 51 database tests passed. A headless Chrome walkthrough covered both features and a 390px-wide layout.
- Debt: no screen or endpoint restores a voided purchase. `pg` warns about parallel queries when Prisma loads relations inside a transaction, so those reads happen after it.
- **Phase 5:** market observations, asking-price reference, monthly statistics, price history chart and filters; Recharts 3.11.3 added. No schema change. 24 unit and 58 database tests passed. A headless Chrome walkthrough covered recording, filtering, editing, voiding and a 390px-wide layout.
- Debt: an item's observations are loaded all at once (the log shows 8 at a time). Price increase and decrease come with reports in Phase 6.
- **Phase 6:** dashboard (now the front page), reports and Redis caching. No schema change. 27 unit and 63 database tests passed. A headless Chrome walkthrough covered empty and filled states, refresh after a change, and a 390px-wide layout.
- Debt: dashboard and report queries scan the whole collection, which suits a personal collection; value over time runs the valuation once per month shown.
- **Phase 7:** BullMQ worker with two scheduled jobs, retries, logging and a command-line tool; storage adapter gained `list` and `move`. No schema change. 32 unit and 67 database tests passed. With the development worker running, both schedules were registered; a worker with Redis unreachable logged once and shut down.
- Debt: no health check for the worker yet, and nothing alerts on a failed job (Phase 8).
- **Phase 8:** production images and Compose stack with Caddy, health checks, S3 storage adapter, backup and restore scripts, password command, request limit, security review and deployment guide. 35 unit and 68 database tests passed; both storage adapters passed the same checks. The stack was run locally over HTTPS with a self-signed certificate: walkthrough, backup, restore and isolation checks.
- Not verified: a real VPS, x86, a public certificate, cron, and the S3 adapter against a commercial provider.
- Debt: API and worker images are about 940 MB, partly the Prisma command-line tool pulled in as a peer dependency.

## Language

The UI is in Indonesian (default) or English, chosen with the ID / EN switch and kept in the `lang` cookie. The English text in the code is the key: wrap new text in `t()` from `client/lib/i18n` and add the Indonesian to `id.js`. A missing entry shows the English. The API stays English; the client translates its messages. What users type is never translated.

## Account

`GET`/`PATCH /account` (name and username), `POST /account/password` (needs the current one when there is one; ends other sessions), `POST`/`DELETE /account/avatar` and `GET /account/avatar/file`. Sign-in takes an email or a username in the `email` field. Usernames are stored lowercase and never contain `@`. The photo is cropped square, private to its owner, stored under `avatars/`, which the file sweep also covers.

## Sub-units

A `Unit` is a child of a group (EXO → EXO-CBX). `UnitMember` picks its members from the group's own, so nobody is entered twice. Items, wishes and eras can point to a unit, and triggers keep it inside their group. Unit names are unique per group and, like the rest of the catalog, only the creator changes them. The artist lookup reads MusicBrainz "subgroup" relations to suggest units and to keep sub-units from being added as separate groups.

## Comparing prices for a wish

`GET`/`POST /wishlist/:id/offers` and `PATCH`/`DELETE /wishlist-offers/:id`. An offer is a price, optional postage in rupiah, a source and a link. The list puts available offers first, cheapest total first. Offers are frozen once the wish is acquired and deleted with it. "I got it" can fill the purchase from one.
