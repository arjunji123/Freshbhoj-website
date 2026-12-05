# Customer web foundation

Shared by every page under `app/(customer)/**`. Backend contract mirrors the mobile app
(`freshbhoj app/src/api/endpoints/*.ts`); base URL is `NEXT_PUBLIC_BASE_URL` + `/api/v1`.

## Auth
- `lib/customerApi.ts`
  - `customerFetch<T>(path, { method, body, query, skipAuth, signal })` resolves with the `data` of the
    `{ message, data }` envelope, throws `CustomerApiError` (`status`, `message`, `code`, `retryAfterSeconds`,
    `isNetworkError`, `isRateLimited`). Attaches the access token, single-flight refresh + one retry on 401
    (dead refresh token -> clears session, redirects to `/signin`). `FormData` bodies are sent as multipart.
  - Add endpoint modules as `lib/<thing>Api.ts` that call `customerFetch` (same paths/payloads as the app).
  - `customerAuthApi`: `identify` (`POST /auth/identify`), `sendOtp` (`/auth/otp/send`), `verifyOtp` (`/auth/otp/verify`),
    `logout` (`/auth/logout`), `me` (`/auth/me`). Token refresh: `/auth/token/refresh`. `customerProfileApi`:
    `/customer/profile`, `/customer/profile/complete`, `PATCH /customer/profile/location`, `POST /referral/redeem`.
  - `toE164(phone)` -> `+91XXXXXXXXXX`.
- `lib/CustomerAuthProvider.tsx` (mounted in the ROOT layout, so marketing + auth pages share it)
  - `useCustomerAuth()` -> `{ user, status, isSignedIn, loadError, login(verifyResult), refreshUser(), setUser(u), logout() }`
  - `status`: `loading | anonymous | pending (PENDING_PROFILE) | authenticated`. First client render is `loading`.
- `lib/RequireCustomer.tsx`: `<RequireCustomer>` redirects anonymous -> `/signin?next=<path>`, pending -> `/signup/details`.
  `app/(customer)/layout.tsx` already applies it; pages in the group do NOT need to wrap again.
- Tokens: `localStorage` `fb_customer_tokens` (+ `fb_customer_user` display snapshot). Kitchen tokens stay in `fb_kitchen_tokens`.
- `lib/useAuthHint.ts`: network-free "who is signed in" for provider-less UI (marketing header).

## Shell (`app/(customer)/`)
- `layout.tsx` -> `CustomerShell.tsx`: sidebar (>=1024px), top bar (logo, location chip, search, bell, cart badge, profile menu),
  bottom tab bar on mobile. Content area is `max-w-[1700px]`; pages just render their content (no extra page chrome).
- `lib/customerNav.ts`: `CUSTOMER_NAV` (add a page = add one item), `CUSTOMER_ROUTES` (cart `/cart`, notifications `/notifications`,
  profile `/profile`, search `/explore?q=`). Routes: `/explore /feed /my-fit /orders /subscriptions /favourites /following /wallet /profile`.
  `/bhojfit` is the public marketing page, so signed-in Bhoj Fit is `/my-fit`.
- `lib/useCartCount.ts`: STUB returning 0 (commerce agent implements; the badge is already wired).
- `/explore` is a placeholder skeleton; the browse agent replaces `app/(customer)/explore/page.tsx`.

## Public auth pages
- `/signup` (choose user/kitchen, `?as=`, `?phone=`, `?ref=`), `/signin`, `/signup/details` (name/email, referral, location).
- Reusable pieces in `app/Components/auth/` (`AuthShell`, `OtpInput`, `OtpStep`, `PhoneField`, `authFlow.ts`).
- Redirects: `/pre-register -> /signup`, `/partner/login -> /signin` (next.config.ts).
