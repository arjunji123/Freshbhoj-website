# FreshBhoj website: end-to-end & regression tests

Playwright suite covering the public site, auth, the customer web app, the kitchen partner portal and the owner admin.
It drives a real browser (system Google Chrome, no browser download) against a **running** dev server and a **running local
backend** with real data. There is no API mocking, with one exception: kitchen image uploads (`/partner/upload`, backed by
Cloudinary) are stubbed in the menu-CRUD test.

## Prerequisites

| Need | Default | Override |
| --- | --- | --- |
| Website dev server (already running, do **not** run `next build` while it runs) | `http://localhost:3100` | `E2E_BASE_URL` |
| Backend API | `http://localhost:4021/api/v1` | `E2E_API_URL` |
| Dev OTP | `123456` | `E2E_DEV_OTP` |
| Admin access code | read from `../freshbhoj backend/.env` (`ADMIN_ACCESS_CODE`) | env var `ADMIN_ACCESS_CODE` |
| Chrome | `channel: "chrome"` | `E2E_CHROME_PATH=/path/to/chrome` |
| Parallel workers | 3 | `E2E_WORKERS=2` |

The website must have been started with `NEXT_PUBLIC_BASE_URL` pointing at the same backend as `E2E_API_URL`
(the browser talks to that backend, the test helpers talk to `E2E_API_URL`). The suite refuses to run against port 4000
and aborts any browser request to `localhost:4000`. The backend must run with `SHOW_DEMO_DATA=true` (5 seeded demo kitchens;
demo partners `+919999900101..105`, any OTP `123456`). The admin code is read in `playwright.config.ts` and is never printed.

## Running

```bash
npm run e2e              # everything: functional + 4 responsive projects (~5 min)
npm run e2e:smoke        # @smoke-tagged functional tests only (~1 min)
npm run e2e:responsive   # layout/a11y/console sweep of every page at 375, 768, 1280 and 1536 px
npm run e2e:admin        # admin specs only
npm run e2e:headed       # functional project in a visible browser
npm run e2e:report       # open the last HTML report (e2e/.report)
npx playwright test e2e/specs/auth.spec.ts -g "wrong OTP"     # one test
npx playwright test --project=r-mobile e2e/responsive          # one viewport
npx playwright test --debug e2e/specs/partner.spec.ts          # inspector
```

## Structure

```
playwright.config.ts          projects, env handling, reporters, global teardown
e2e/
  fixtures.ts                 `test` with auto diagnostics + sign-in fixtures, overflow detector, settle()
  global-teardown.ts          deletes throwaway users/kitchens the run created (E2E_KEEP_DATA=1 to keep)
  helpers/
    api.ts                    backend calls: customer/kitchen/admin login, unique phones
    data.ts                   fixtures via API: address, cart, order, full kitchen onboarding, status changes
    pages.ts                  registry of every route, grouped by role, + live id discovery
    checks.ts                 per-page sweep: overflow + structural a11y + axe
    ui.ts                     OTP/phone helpers
  specs/                      functional flows (project `functional`, 1280x800)
    public.spec.ts            all public pages, SEO meta, nav/footer links, 404, robots/sitemap
    auth.spec.ts              sign-in detection (new/user/kitchen/both), wrong OTP, validation, sign-up (user + kitchen)
    guest-browse.spec.ts      signed-out browsing (explore/dish/kitchen/category/feed/Bhoj Fit), Sign in / Sign up navbar, sign-in prompt for save/follow/like/add-to-cart, `?next=` return + action replay, dynamic sitemap + robots, reel `sourceReelId`, checkout 409 `COUPON_UNAVAILABLE`
    customer-browse.spec.ts   explore, meal, kitchen tabs, favourites, follow, addresses, profile, logout, guards, expired token
    customer-orders.spec.ts   cart, coupon, checkout COD, tracking, cancel, review, reorder, chat, wallet, meal-plan wizard
    partner.spec.ts           demo partners, order lifecycle, onboarding, menu CRUD, timings, suspended state, guards
    admin.spec.ts             login/expiry/logout, every page, users table (search/sort/page), ban/unban, kitchen suspend, CSV, Cmd+K
    w1d-platform.spec.ts      footer + /delete-account (customer, kitchen, both-types chooser), invoices (customer, kitchen, admin; bill of supply vs tax invoice), GSTIN field, direct upload to Cloudinary (signed POST, errors, multipart fallback; Cloudinary routed/mocked), admin "Run weekly batch", JSON-LD + sitemap. Needs a backend with the w1d endpoints: `E2E_API_URL=http://localhost:40xx/api/v1`
    known-backend-issues.spec.ts   annotated backend bugs (tighten the assertions when fixed)
  responsive/layout.spec.ts   every page at 4 viewports (projects r-mobile / r-tablet / r-desktop / r-wide)
  visual/visual.spec.ts       opt-in screenshot comparison (see below)
```

### Viewport matrix

| Project | Viewport | Runs |
| --- | --- | --- |
| `functional` | 1280x800 | `e2e/specs/**` |
| `r-mobile` | 375x812 (touch) | `e2e/responsive/**` |
| `r-tablet` | 768x1024 | `e2e/responsive/**` |
| `r-desktop` | 1280x800 | `e2e/responsive/**` |
| `r-wide` | 1536x864 | `e2e/responsive/**` |
| `visual`, `visual-mobile` | 1280x800, 375x812 | `e2e/visual/**`, only with `E2E_VISUAL=1` |

### What the cross-cutting sweep asserts (every page, every viewport)

* HTTP < 400 and no "application error" text.
* **No horizontal overflow**, measured from element bounding boxes (`html { overflow-x: clip }` makes `scrollWidth` lie).
  Intentional horizontal scrollers, fixed layers, SVG/canvas/maps are exempt.
* **No console errors, uncaught page errors or 4xx/5xx API responses** (auto fixture `diag`). Allow-list lives in
  `KNOWN_NOISE` in `fixtures.ts` (missing seed images, offline third-party CDNs, Calendly CORS on localhost). A test that
  provokes an error on purpose calls `diag.expectApiFailure(/regex/)`.
* Structural a11y: every `<img>` has `alt`, every visible button/link has an accessible name, every form control is labelled,
  exactly one visible `<h1>`, `<html lang>`.
* `@axe-core/playwright` (WCAG 2 A/AA, colour-contrast disabled): **critical** violations fail, others are attached as
  `axe-non-critical` annotations in the HTML report (a backlog, not a gate).

## Test data hygiene (shared local DB)

* Every test creates **unique phones** (`uniquePhone()`), customers and kitchens; the 5 demo kitchens are never edited.
  The only writes to demo kitchens are orders placed by throwaway customers (to exercise the real partner flow).
* A per-test `janitor` fixture admin-cancels any order a test placed. `global-teardown.ts` soft-deletes the fixture users
  (phones are logged to `e2e/.results/phones.log`) and hard-deletes fixture kitchens named `E2E ...` that have no orders.
* Not removable (by backend design): the cancelled/delivered orders themselves, and kitchen *accounts* created only by the
  sign-up UI test. Set `E2E_KEEP_DATA=1` to skip cleanup when debugging.

## Adding tests

1. Import `test, expect` from `../fixtures` (not `@playwright/test`) to get the splash bypass, `:4000` guard and strict
   console/API diagnostics.
2. Need a signed-in user? Ask for a fixture: `customer` (fresh, profile complete), `partner` (demo kitchen; `test.use({ partnerIndex: 1 })`
   for the others), `admin`. Create state through `helpers/data.ts` (API) and use the UI only for what you are testing.
3. Locate by role/label (`getByRole`, `getByLabel`). The apps are accessible enough for this; add `aria-label`s in the app
   rather than test ids when something is unreachable.
4. Tag fast, high-value tests with `@smoke` in the title.
5. New route? Add it to `helpers/pages.ts`; the responsive sweep picks it up for all four viewports.
6. Never hard-code the admin code or tokens; never point tests at port 4000, live, Neon or Vercel.

## Visual regression (opt-in)

Not part of `npm run e2e`. Baselines are per-machine and git-ignored (`e2e/.snapshots`).

```bash
npm run e2e:visual:update   # create / refresh baselines (public static pages at 1280 and 375)
npm run e2e:visual          # compare; diffs land in e2e/.results and the HTML report
```

## Manual checklist (not automatable here)

* Real payments: Razorpay checkout, UPI intent, failed/aborted payment, refunds, wallet top-up, payouts (backend returns `PAYMENTS_DISABLED` locally).
* Real SMS/OTP delivery, OTP expiry/resend timing and rate-limit copy with a real number.
* Real devices: iOS Safari (100vh/URL bar, safe areas, `type=time` pickers), Android Chrome, notch devices, landscape, low-end CPU.
* Google/Apple maps and geolocation prompts (location step in sign-up and addresses; permission denied path).
* Image/video uploads with real files (HEIC from iPhone, 20 MB limit, slow networks) and Cloudinary rendering.
* Push/email notifications, WhatsApp deep links (`wa.me`), `tel:` links.
* Real-time behaviour over time: order tracking polling while a kitchen advances an order in another browser, chat.
* SEO in production (sitemap submitted, canonical host, OG images in a link-preview debugger), Calendly widget on `/contact-us`.
* Cross-browser: Firefox and WebKit (the suite runs Chrome only).
* Accessibility with a screen reader and colour contrast (axe contrast rule is disabled in the sweep).
* Browser back/forward, multi-tab sign-out, offline mode.

## Known flaky / sensitive areas

* **Parallel OTP on the same phone**: the demo partner phones are shared; `kitchenLogin` retries on "OTP expired" races and
  sessions are cached per worker. If you add tests that log in as a demo partner, use the `partner` fixture.
* **Demo partner order board** shows orders from every run; tests locate their own order by number. A very long-running
  shared DB makes the board slow; use `E2E_WORKERS=2` if the dev server is struggling (first compile of a route is slow).
* **Dev-server cold compiles**: the first hit of a page can take several seconds; timeouts are generous (45 s navigation).
* Tests that depend on seed content (demo kitchen names, `TIFFIN50` coupon, Maa Annapurna menu) fail if the seed changes.
* **Hydration warning on `/bhojfit` under parallel load**: with 3 workers hitting the Next *dev* server, `/bhojfit` occasionally
  logs "Hydration failed ... features grid" (about 1 in 5 loads; never with `E2E_WORKERS=1`; the source has no client/server
  branching in that section, so it looks like a dev-server concurrency artifact). The config retries once, so it shows up as
  "flaky". To rule it out for good, run the suite against a production build on another port (`next build && next start -p 3200`
  while the dev server is NOT running, `E2E_BASE_URL=http://localhost:3200`).
* The kitchen/user quick-filter counts in the admin move constantly, so tests never assert counts.

## Known backend issues found by the suite

See `e2e/specs/known-backend-issues.spec.ts` (probabilistic races are surfaced as report annotations):

* `GET /customer/wallet` (and sibling wallet reads): concurrent first reads race on lazy wallet creation and one request
  answers `409 "That record already exists."`. The web client now retries such a GET once (`lib/customerApi.ts`), but the
  backend should upsert.

## Platform controls (`e2e/specs/w1c-platform-controls.spec.ts`)
App availability, legal editor and reports. Needs a backend that has these endpoints: `E2E_API_URL=<backend>/api/v1 E2E_BASE_URL=<site> npx playwright test e2e/specs/w1c-platform-controls.spec.ts --project=functional`.

## Kitchen feature batch (`e2e/specs/partner-w1b.spec.ts`)
Review reply box, suspended page reason + support, closures and overnight validation on timings, menu bulk bar (price preview), earnings CSV export, new-order alert mute. Run against a backend with the `kitchen-w1b` endpoints: `E2E_API_URL=<backend>/api/v1 E2E_BASE_URL=<site> npx playwright test e2e/specs/partner-w1b.spec.ts --project=functional`.

## Broadcasts (admin) and customer Offers
`e2e/specs/w2e-broadcasts.spec.ts`: admin Broadcasts page (nav entry, validation, empty audience cannot be sent, live audience count, confirm dialog, scheduled -> send now / cancel from History, status filter in the URL, test-send, 375/768/1280 overflow) and the customer web notification list (Offers tab, deep link followed, external links ignored, unread dot clears). Push itself is covered by the backend suite (fake FCM transport). The backend caps broadcasts per 24 h (`BROADCAST_MAX_PER_DAY`, default 10); the spec sends about 5 per run and skips itself when the cap is nearly reached, so start the test backend with `BROADCAST_MAX_PER_DAY=1000`.

## Admin roles and staff (`e2e/specs/w2g-admin-rbac.spec.ts`)
Owner creates staff (code shown once), staff sign in on the real login form, viewer/finance/support nav and no-access views, rotate and deactivate end sessions, My account menu, BhojAI/Ledger/Security/Staff/Account render at 375/768/1280 without overflow, OTP reveal is audited, audit Actor filter, user drawer ledger. Run against a private backend: `E2E_API_URL=http://localhost:40xx/api/v1 ADMIN_ACCESS_CODE=... npx playwright test e2e/specs/w2g-admin-rbac.spec.ts`.

## Checkout features batch (W2F)

`e2e/specs/w2f-checkout.spec.ts`: tip chips + custom tip validation (order stores the tip), "Deliver later" slot picker -> SCHEDULED order -> free cancel, kitchen Scheduled tab + admin "Promote due orders now", order help request -> admin reply -> customer sees it, cancelled-order state, kitchen creates a coupon (limit error, then success) and admin sees it with the kitchen as creator, website guest cart (no sign-in prompt, survives reload, different-kitchen conflict, merge into the account on sign-in with replace semantics), and 375/768/1280 overflow checks. Needs a backend with the W2F endpoints and a 24+ character `ADMIN_ACCESS_CODE`: `E2E_API_URL=http://localhost:40xx/api/v1 E2E_BASE_URL=<site> ADMIN_ACCESS_CODE=... npx playwright test e2e/specs/w2f-checkout.spec.ts --project=functional`. Set `W2F_SHOTS=<dir>` and add `-g screenshots` to capture the `w2f-*` screenshots.

`guest-browse.spec.ts` changed: add-to-cart no longer opens the sign-in prompt (it builds a local guest cart), and `/cart` is browsable signed out; favourite/follow/like/save still prompt.

## Admin role UI (`e2e/specs/admin-role-ui.spec.ts`)
Creates one staff account per role (ADMIN, SUPPORT, FINANCE, VIEWER) through the owner API (needs `ADMIN_ACCESS_CODE`; codes never printed) and, for each, checks against that role's real `/admin/auth/me` permissions: every admin page loads or shows the no-access view and never produces a 403 or error toast while browsing; header/tab write controls (New coupon/banner/FAQ/area/partner, Compose, weekly batch) and read-only notices; row action menus are never empty and never start with a divider; coupon/order/user/kitchen/meal drawers hide write actions; blocked URLs show `adm-no-access` at 375 and 1280. A name check asserts every `resource:action` literal in `app/admin` + `lib/admin` exists in the backend `admin-permissions.ts`. Add `E2E_ROLE_SHOTS=<dir>` to also write 375/1280 screenshots of the read-only roles. The test is serial and takes ~3 minutes. Controls declare their permission with `perm="resource:action"` (`Button`, `IconButton`, `Switch`, `MenuItem`) or `<Can>`/`<PermFieldset>` from `app/admin/_ui`.
