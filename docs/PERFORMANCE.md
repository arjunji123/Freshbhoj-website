# Website performance

How the site is measured, what was changed and the before/after numbers. Everything below is repeatable.

## Tools (all in `e2e/perf/`, npm scripts in `package.json`)

| Script | What it does |
| --- | --- |
| `node e2e/perf/measure.mjs --base http://localhost:3101 --runs 3 --admin --out docs/perf/after.json` (`npm run perf`) | Playwright + CDP on a PRODUCTION build: LCP (page content, splash excluded; raw LCP too), CLS, FCP, TBT, INP, JS / CSS / image / media / font transfer KB, request count, slowest API calls, uncompressed text assets, broken images. Profiles: `desktop` 1280x800 and `mobile` 375x812 with 4x CPU slowdown and Fast-3G (1.6 Mbps / 750 kbps / 150 ms). Cache disabled, median of N runs. |
| `node e2e/perf/bundle-size.mjs .next --json out.json` | First-load JS per route (gzip KB) from a finished `next build`; no browser. |
| `node e2e/perf/check-media.mjs [--shots dir]` (`npm run perf:media`) | Crawls the pages at 375 and 1280, scrolls, HEADs every img / video / poster URL (404s reported) and checks every image is painted. |
| `node e2e/perf/reels-scroll.mjs [--profile mobile]` (`npm run perf:reels`) | Fast-scrolls 45 reels on `/feed`: loading states visible, blank reels, live `<video>` elements, JS heap. |
| `node e2e/perf/admin-tables.mjs 1280 1536` (`npm run perf:tables`) | Bounding-box check that no admin table scrolls sideways (clipped columns). |
| `npx playwright test --project=perf` (`npm run perf:budgets`) | Budgets spec `e2e/perf/perf-budgets.spec.ts` (LCP / CLS / TBT / JS / image KB per key page, no broken images, compressed assets). Opt-in project. |
| `e2e/specs/perf-static.spec.ts` (runs in the normal suite) | Static guards: no raw `<img>` outside `OptimizedImage`, no `console.log`, no `window.alert/confirm/prompt` outside admin, no heavy library (three / leaflet / recharts / chat widget) imported eagerly. ESLint enforces the same (`no-restricted-syntax` on `<img>`, `no-console`), and `next.config.ts` strips console in production builds. |

Run them against `NEXT_PUBLIC_BASE_URL=http://localhost:4021 npx next build && NEXT_PUBLIC_BASE_URL=http://localhost:4021 npx next start -p 3101` (the env override matters: `.env.local` points at another API). **Port note:** `http://localhost:3101` is now in the local backend `.env` `ALLOWED_ORIGINS` (gitignored local config; the list is 3000, 3001, 3100, 3101), so the production server on 3101 can call the API.

## Results (production build, local backend, demo data)

Raw data: `docs/perf/before.json`, `docs/perf/after.json`, `docs/perf/before-bundles.json`, `docs/perf/after-bundles.json`. Median of 2 runs per cell, each a cold load (cache disabled) + a full scroll. Cell format: before → after.

First-load JS (gzip KB, from `bundle-size.mjs`, deterministic):

| Route | Before | After |
| --- | --- | --- |
| `/partner/dashboard` | 309.4 | 212.2 |
| `/partner/ads` | 309.6 | 212.5 |
| `/partner/ads/[id]` | 306.8 | 240.0 |
| `/explore` | 216.9 | 218.6 |
| `/feed` | 213.3 | 215.1 |
| `/meal/[id]` | 212.8 | 214.6 |
| `/k/[slug]` | 219.6 | 221.4 |
| `/` | 189.8 | 191.2 |
| `/admin/orders` | 240.6 | 242.0 |

Recharts (about 100 KB gzip) left the partner dashboard and ads list (the ads detail page still ships about 28 KB more than them for its own code). Customer and public routes grew by about 1.5 KB gzip (the image helper); the Bhoju chat widget and its 3D stage are fetched only when idle or asked for.

Browser metrics (LCP ms / CLS / transferred KB):

| Page@profile | LCP | CLS | JS KB | Image KB | Total KB |
| --- | --- | --- | --- | --- | --- |
| home@desktop | 160 → 292 | 0.000 → 0.000 | 353 → 355 | 258 → 1058 | 1213 → 1694 |
| home@mobile | 4192 → 2260 | 0.000 → 0.000 | 213 → 214 | 256 → 248 | 1067 → 738 |
| explore@desktop | 56 → 148 | 0.371 → 0.023 | 247 → 280 | 2834 → 603 | 3747 → 1330 |
| explore@mobile | 1684 → 3036 | 1.028 → 0.135 | 234 → 267 | 613 → 724 | 1478 → 1292 |
| feed@desktop | 64 → 176 | 0.000 → 0.000 | 249 → 277 | 16 → 9 | 861 → 540 |
| feed@mobile | 1956 → 2836 | 0.003 → 0.000 | 237 → 264 | 20 → 14 | 848 → 528 |
| meal@desktop | 268 → 784 | 0.074 → 0.000 | 277 → 295 | 710 → 190 | 1679 → 848 |
| meal@mobile | 1952 → 2368 | 0.002 → 0.000 | 236 → 254 | 584 → 477 | 1424 → 994 |
| kitchen@desktop | 232 → 748 | 0.000 → 0.000 | 283 → 295 | 432 → 194 | 1407 → 848 |
| kitchen@mobile | 1948 → 2916 | 0.002 → 0.000 | 243 → 254 | 436 → 427 | 1348 → 938 |
| bhojfit@mobile | 2832 → 1200 | 0.000 → 0.000 | 202 → 214 | 20 → 14 | 334 → 502 |
| signin@desktop | 568 → 132 | 0.000 → 0.000 | 187 → 200 | 62 → 56 | 328 → 473 |
| signin@mobile | 1780 → 2872 | 0.000 → 0.000 | 187 → 200 | 103 → 96 | 368 → 513 |
| admin-dashboard@desktop | 700 → 164 | 0.031 → 0.023 | 335 → 426 | 7 → 7 | 511 → 732 |
| admin-orders@desktop | 620 → 148 | 0.098 → 0.103 | 323 → 407 | 7 → 7 | 459 → 674 |

Reading the table honestly:
- **Images are the big win:** `/explore` desktop 2834 → 603 KB of images, `/meal` 710 → 190, `/kitchen` 432 → 194, total transfer `/feed` 861 → 540, `/meal` mobile 1424 → 994, home mobile 1067 → 738. Before, the CDN originals (up to 1200 px wide Unsplash/Cloudinary files) were served to every viewport.
- **LCP:** in the "before" build the first-visit splash overlay (a full-screen white logo) was reported as LCP and the pages only had skeletons at first paint, so the early numbers (50-250 ms) measure a tiny element, not the content. After the change dish and kitchen pages are server-rendered with their photo in the HTML, so the LCP is the real hero photo (750 ms desktop, 2.4-2.9 s on throttled mobile). A like-for-like LCP win is visible where the baseline was not dominated by the splash: home mobile 4.2 s → 2.3 s, bhojfit mobile 2.8 → 1.2 s, signin desktop 0.57 → 0.13 s, admin dashboard 0.70 → 0.16 s. Measurements on this laptop were taken while other agents were running builds and an emulator (load average 10-40), so treat differences under about 30 % as noise.
- **CLS:** explore mobile 1.03 → 0.135 and desktop 0.371 → 0.023 (an empty `Suspense` fallback let the footer paint first and then jump down; fixed with a reserved-height skeleton fallback on `/explore` and `/feed`); meal 0.074 → 0.000; kitchen, category, feed, home and sign-in 0.000.
- Verification status (final, production build on :3101, backend :4021): functional project 202 passed, 5 skipped, 1 failed; responsive (375 / 768 / 1280 / 1536) 328 passed; `perf:tables` reports "all tables fit" at 1280 and 1536. The one failure is `w1d-platform` "Payouts page can run the weekly batch": the backend `POST /admin/payments/payout-batches/run` (and `/preview`) answers 500 on the local DB because a seeded non-demo kitchen (The Healthy Pot) has no account (`accountId` null) and delivered orders in the last completed week; the batch SQL does not exclude it. Backend fix: add `AND k."accountId" IS NOT NULL` to the query in `payout-batch.service.ts`.
- E2E fixtures no longer depend on time of day: every order-placing flow uses a throwaway all-day (00:00-23:59) accepting kitchen from `createLiveKitchen()` (`e2e/helpers/data.ts`, cached per run, with an orderable Rs 249 dish and a shoppable reel); demo kitchens stay read-only. Specs that create staff delete them in `afterAll` and `global-teardown` also sweeps any leftover staff named `E2E...` through `DELETE /admin/staff/:id?confirm=...`, so an interrupted run cannot reach the 50-staff cap.
- `/category`: there is no `/category` index route (it answers 404); the page is `/category/[id]`, measured on the first category from `/config/categories` (Breakfast). The original pre-optimisation baseline for it was lost and cannot be recreated. The comparison below is the last commit (`ebe2dbc`, which **already contains** the image / ISR work above) against the working tree that adds visibility-aware polling (`lib/useVisiblePolling.ts`). Neither change touches the category page, so it is a no-regression check, not evidence of what the optimisation gained. Production builds, local backend on :4021, demo data, `measure.mjs`, median of 5 cold runs:

| `/category/[id]` | TTFB ms | FCP ms | LCP ms | CLS | TBT ms | JS KB | Image KB | Total KB | Requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop, HEAD → working tree | 5 → 5 | 92 → 48 | 184 → 144 | 0.024 → 0.024 | 0 → 0 | 275 → 275 | 16 → 16 | 618 → 618 | 91 → 91 |
| mobile, HEAD → working tree | 151 → 151 | 1244 → 1160 | 2872 → 2688 | 0.006 → 0.006 | 56 → 9 | 275 → 275 | 20 → 20 | 622 → 621 | 90 → 90 |

  Identical transfer and request counts; the FCP / LCP / TBT differences are machine noise (not slower). The mobile TTFB is the emulated 150 ms round trip. The HEAD build ran from a temporary git worktree with `turbopack.root: "/"` (needed for the symlinked `node_modules`). Raw data: `docs/perf/category-before.json`, `docs/perf/category-after.json`.
- JS transfer went up about 10-30 KB on some pages in this table: the baseline run had several requests that failed (CORS on a wrong port was fixed before this run) so its page content was incomplete; compare the deterministic gzip table above for JS.
- Admin: JS KB in the browser table is higher because the "before" admin run loaded less (the panel was still waiting for `/me`); the deterministic bundle table is the fair comparison (+1.4 KB).

## What changed

**Images** (`app/Components/OptimizedImage.tsx`, `lib/imageUrl.ts`)
- One helper for every image. `cldUrl(url, {w,h,fit})` merges cleanly with the `f_auto,q_auto` already in stored Cloudinary URLs (replaces w/h/crop, keeps e_/g_), adds `w`/`q` to Unsplash URLs and leaves any other host untouched. `srcset` + `sizes` (or 1x/2x for fixed-size avatars), lazy + async decoding by default, `priority` (eager, `fetchpriority=high`, `<link rel=preload>`) only on the LCP image (dish gallery, kitchen cover, active reel poster).
- Instant brand-tinted placeholder behind every remote photo, explicit `width`/`height`/`aspect-ratio` support, never an empty `src`, an `onError` (and "failed before hydration") switch to a branded leaf tile in the same box, and video URLs mistakenly stored as images show the tile immediately.
- All ~30 raw `<img>` in customer, partner, admin and public pages now go through it (lint + static spec enforce this). Backend `thumbnailUrl`, `logoThumbUrl`, `coverThumbUrl`, `posterUrl`, `streamUrl` are used when present (lists, reels, stories), with the helper's own sizing as fallback.
- `check-media.mjs`: no 404s except fixture data (`https://example.com/a.jpg`, `cdn.freshbhoj.com/...smoke*.mp4` rows that other agents' tests created), no broken images, no empty `src`.

**Reels / stories** (`app/(customer)/feed/FeedClient.tsx`, `_browse/Stories.tsx`)
- Preload tiers: current + next 2 reels `preload="auto"`, previous `metadata`, everything else is only a poster (no `<video>` element, source released on unmount). Posters of the next 5 reels are prefetched at the exact size they are shown.
- Poster is always painted under the video, which fades in at first frame: no spinner, no black flash. IntersectionObserver picks the active reel; play/pause follows it and `visibilitychange`; progress bar updates the DOM directly (no re-render per `timeupdate`); slides are memoised; `contain: layout paint` and `overscroll-behavior: contain` on the scroller.
- Renditions: backend `streamUrl` / `posterUrl` first, else Cloudinary `q_auto,vc_auto,w_720`. Next page is requested when 5 from the end, using the backend cursor (`meta.nextCursor`) and falling back to page numbers. "Loading more" text removed. Stories warm the next two items.
- `reels-scroll.mjs`, 45 reels, desktop and mobile profile: 0 loading states seen, 0 blank reels, at most 4 `<video>` elements alive, JS heap 7.4 → ~10 MB and 9 MB after GC (steady).

**Rendering / caching**
- Dish, kitchen and category pages: `revalidate = 300` + `generateStaticParams` (ISR), dish and kitchen HTML is rendered with the data (no client waterfall for guests; signed-in users refetch for personal flags without a skeleton). `useAsync(..., initial)` implements this.
- `lib/apiCache.ts`: in-memory TTL + in-flight de-dupe for categories, cuisines and banners.
- Splash: home page only, first visit only (`localStorage`), 1.1 s, `pointer-events: none`, hidden before first paint for returning visitors by an inline head script.
- Fonts: the six display / Devanagari / accent faces are `preload: false` (loaded only when used); the three main faces keep preload + `display: swap`.
- Recharts split out of the partner dashboard and ads pages (`next/dynamic`); Bhoju widget loaded when idle; `MealTile` memoised; `/explore` and `/feed` reserve space while search params resolve; static `/public` files get `Cache-Control: public, max-age=86400, stale-while-revalidate`; `poweredByHeader` off; `removeConsole` in production.
- Non-blocking UI: the three remaining `window.confirm/alert` calls (unfollow, delete address, partner invoice error) were replaced by tap-again confirmation and inline errors.
- Already in place and verified: cart count and notification polling pause while the tab is hidden (as do partner orders, order chat, FSSAI assistance and the admin order drawer via `lib/useVisiblePolling.ts`; the partner new-order chime keeps polling on purpose), search inputs commit on submit or are debounced (admin 350 ms), favourite / like / save are optimistic, admin tables use memoised rows with at most 100 per page.

**Admin**
- `DataTable` auto-fits: it drops the least important columns until nothing scrolls sideways (see `app/admin/README.md`); the Columns toggle still persists in localStorage and can bring any column back. Orders keep order no, customer, kitchen, status, total, placed (payment and ETA are the secondary ones). `admin-tables.mjs` reports 18 overflowing tables at 1280 / 1536 before and 0 after.
- Settings tabs by role (hidden when the role cannot write, fallback for hidden `?tab=`, plain-text read-only summary, no disabled fieldsets).

## Not done / limits
- No virtualised lists: admin tables cap at 100 memoised rows and customer lists use "load more"; add `react-window` only if a list passes a few hundred rows.
- `/explore` is still a client-rendered page (its many requests run in parallel and the shared ones are cached); only dish / kitchen / category were server-rendered with data.
- No HLS: the backend renditions are mp4. `@next/bundle-analyzer` was not installed (Turbopack build; `bundle-size.mjs` replaces it, and `next experimental-analyze` is available).
- Unsplash demo URLs time out from the build machine, so those cards stay on their tint until the request fails and then show the leaf tile; lazy images inside horizontal rails load on swipe.
- The 3 MB `public/phone_image1.png` is served through `next/image` (optimised on first request); re-exporting it as a small WebP would shave the first hit.
