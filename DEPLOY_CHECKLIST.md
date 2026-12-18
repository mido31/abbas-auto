# ABBAS AUTO — Production Checklist: Firebase App Check (`ReCaptchaV3Provider`) & Firebase Console Rules

Use this checklist before enabling App Check enforcement or going live with Firestore rules in production. It maps directly to `src/firebase.ts`, `firestore.rules`, `firestore.indexes.json`, and `firebase.json`.

---

## Phase 1 — Pre-Flight & Environment Hygiene

- [ ] **Confirm target Firebase project & Firestore database ID**
  - Staging / AI Studio database ID: `ai-studio-sparedz-590f4186-f03f-4a92-9335-54039fd03ecf`
  - Standalone production database ID: `(default)` (recommended region: `europe-west1` or `eur3`)
  - Verify `VITE_FIREBASE_DATABASE_ID` matches the exact database you are configuring (note: `src/firebase.ts` passes the named ID when non-empty and not `(default)`).
- [ ] **Verify client build-time environment variables (`VITE_*`)**
  - Set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID`, and `VITE_FIREBASE_RECAPTCHA_SITE_KEY` in your hosting build environment before running `npm run build`.
  - Confirm **no server-only secrets** (`CHARGILY_SECRET_KEY`, `TWILIO_*`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS`) use a `VITE_` prefix.
- [ ] **Verify App Check initialization order in `src/firebase.ts`**
  - `initializeApp(firebaseConfig)` executes first.
  - `initializeAppCheck(app, { provider: new ReCaptchaV3Provider(recaptchaSiteKey), isTokenAutoRefreshEnabled: true })` executes **immediately after** `initializeApp()` and **before** `getFirestore(...)` / `getAuth(app)`.
  - `FIREBASE_APPCHECK_DEBUG_TOKEN = true` is gated strictly behind `import.meta.env.DEV === true` so debug tokens never run in production builds.
- [ ] **Restrict browser API keys in Google Cloud Console**
  - Open **APIs & Services -> Credentials**.
  - For `VITE_FIREBASE_API_KEY`: apply **HTTP referrer** restrictions matching only your live origins and limit APIs to Identity Toolkit, Cloud Firestore, Firebase Installations, and Firebase App Check.
  - For `VITE_GOOGLE_MAPS_API_KEY`: apply **HTTP referrer** restrictions and limit APIs to Maps JavaScript, Places, and Routes/Directions.

---

## Phase 2 — Google reCAPTCHA v3 Setup (`ReCaptchaV3Provider`)

- [ ] **Create a dedicated production reCAPTCHA v3 key pair**
  - Open [Google reCAPTCHA Admin](https://www.google.com/recaptcha/admin/create).
  - Select **Challenge (v3)** — *do not use v2 checkbox/invisible keys with `ReCaptchaV3Provider`*.
- [ ] **Allowlist every valid hostname (no protocol, no paths, no ports)**
  - Add your production domain(s), e.g. `abbasauto.dz`, `www.abbasauto.dz`, `<project-id>.web.app`, `<project-id>.firebaseapp.com`.
  - If validating on Cloud Run / AI Studio shared URLs, include:
    - `ais-pre-gvxmt26o3zqva3g2lbgagt-12244116180.europe-west1.run.app`
    - `ais-dev-gvxmt26o3zqva3g2lbgagt-12244116180.europe-west1.run.app`
  - Include `localhost` and `127.0.0.1` only on a non-production/dev key (keep production keys scoped to live domains).
- [ ] **Store Site Key & Secret Key in their proper places**
  - Copy the **Site Key** into `VITE_FIREBASE_RECAPTCHA_SITE_KEY` (build-time env var).
  - Keep the **Secret Key** strictly for the Firebase Console App Check registration in Phase 3 (never place it in `.env`, client code, or git).
- [ ] **Confirm CSP & Proxy/CDN headers do not block reCAPTCHA or App Check**
  - If your CDN, reverse proxy, or future `helmet()` config sets a `Content-Security-Policy`, allow:
    - `script-src`: `https://www.google.com/recaptcha/` `https://www.gstatic.com/recaptcha/`
    - `frame-src`: `https://www.google.com/recaptcha/` `https://recaptcha.google.com/recaptcha/`
    - `connect-src`: `https://content-firebaseappcheck.googleapis.com` `https://www.google.com/recaptcha/` `https://*.googleapis.com`
  - Ensure `Referrer-Policy` is not `no-referrer` (use `strict-origin-when-cross-origin`), because reCAPTCHA v3 and HTTP-referrer-restricted API keys inspect the origin referrer.

---

## Phase 3 — Firebase Console: App Check Registration, Metrics & Enforcement

- [ ] **Register the Web App with reCAPTCHA v3 in Firebase Console**
  - Go to **Firebase Console -> App Check -> Apps -> Register**.
  - Select your Web app, choose **reCAPTCHA v3**, paste the **reCAPTCHA v3 Secret Key**, and set **Token TTL** (default `1 hour` is recommended; keep between `1 hour` and `1 day` to balance exchange quota and security).
- [ ] **Configure Debug Tokens for Local & CI Testing**
  - In local dev (`import.meta.env.DEV === true`), open DevTools Console to copy the printed App Check debug token UUID.
  - Register it in **App Check -> Apps -> Manage debug tokens** with a descriptive label and revoke unused tokens regularly.
  - Never commit or embed fixed debug tokens into production builds.
- [ ] **Monitor Unenforced Metrics Before Enforcing (Critical Rollout Gate)**
  - Deploy the production build containing `VITE_FIREBASE_RECAPTCHA_SITE_KEY` while **Cloud Firestore App Check enforcement is OFF**.
  - Let real traffic run for **24–72 hours** (or full QA pass across desktop + mobile Safari/Chrome/Android WebViews).
  - Inspect **Firebase Console -> App Check -> APIs -> Cloud Firestore**:
    - Confirm **Verified requests** approach ~98–100%.
    - Confirm **Unverified / Invalid requests** are not coming from legitimate client flows (check for stripped referrers, ad-blockers, missing `VITE_FIREBASE_RECAPTCHA_SITE_KEY` on a preview URL, or legacy cached service workers in `vite-plugin-pwa`).
- [ ] **Enable Enforcement on Services**
  - Click **Enforce** on **Cloud Firestore** (and **Firebase Authentication** / **Cloud Storage** if enabled in your project).
  - Note: If `vite-plugin-pwa` caches an older HTML/JS bundle without the reCAPTCHA site key, bump the service worker cache / force update before enforcing so returning PWA users aren't locked out.
- [ ] **Document Instant Rollback**
  - If legitimate users see `appCheck/fetch-status-error` or Firestore `PERMISSION_DENIED` spikes immediately after toggling enforcement, click **Unenforce** on **Cloud Firestore** in **App Check -> APIs** (takes effect without redeploying code), inspect the metrics breakdown, and fix the domain/key/PWA cache before re-enforcing.

---

## Phase 4 — Firebase Authentication & Admin Bootstrap

- [ ] **Enable Google Sign-In & Authorized Domains**
  - Open **Firebase Console -> Authentication -> Sign-in method -> Google** -> Enable and set support email.
  - Under **Authentication -> Settings -> Authorized domains**, verify every live hostname (`localhost`, `abbasauto.dz`, `www.abbasauto.dz`, `.firebaseapp.com`, `.web.app`, and any Cloud Run `.run.app` preview/shared URLs).
- [ ] **Verify `email_verified` requirement in `firestore.rules`**
  - `isVerifiedUser()` requires `request.auth != null && request.auth.token.email_verified == true`.
  - If you later enable Phone or Email/Password auth in the Console, remember users without `email_verified == true` will be denied by `firestore.rules` unless you adjust `isVerifiedUser()` intentionally.
- [ ] **Bootstrap `/admins/{uid}` in Firestore**
  - Sign in once with each dispatcher/admin Google account and copy their UID from **Authentication -> Users**.
  - In **Firestore Database** (targeting the active database ID, not a different instance), create `/admins/{uid}` with exact schema matching `isValidAdminDoc`:
    - `email` (`string`, non-empty, <= 160 chars)
    - `grantedAt` (`timestamp`, server time)
  - Note: `firestore.rules` also treats verified `abbas65mismos@gmail.com` as an admin fallback; review whether to keep or remove that hardcoded email in `isAdmin()` once `/admins/{uid}` documents are populated.

---

## Phase 5 — Configuring & Deploying Firebase Console Rules & Indexes

- [ ] **Confirm you are editing the right Firestore database instance**
  - In **Firebase Console -> Firestore Database**, select the active database dropdown (`ai-studio-sparedz-590f4186-f03f-4a92-9335-54039fd03ecf` or `(default)`) **before** checking Rules or Indexes—each database instance maintains its own rules and indexes.
- [ ] **Lint and deploy `firestore.rules` & `firestore.indexes.json` via CLI (preferred over manual Console edits)**
  ```bash
  npx eslint firestore.rules
  firebase use <your-project-id>
  firebase deploy --only firestore
  ```
  - For a named database in `firebase.json`, ensure `"firestore": { "database": "<db-id>", "rules": "firestore.rules", "indexes": "firestore.indexes.json" }` matches the target database (or keep default when targeting `(default)`).
- [ ] **Verify all 8 collection contracts & Eight Pillars controls in Firebase Console -> Firestore -> Rules**
  - **Global default deny**: `match /{document=**} { allow read, write: if false; }` stays at top.
  - **Document ID safety**: `isValidId(id)` enforces `^[a-zA-Z0-9_\-]+$` (1–128 chars) across all collections.
  - **PII isolation**: `users/{userId}` holds non-PII profile fields; email/phone sit in `users/{userId}/private/info` (`allow list: if false` on `private`).
  - **Admin allowlist (`admins/{userId}`)**: readable only by self or admin; writable/deletable only by admin with `grantedAt == request.time`.
  - **Fleet roster (`drivers/{driverId}`)**: readable by verified users; created/deleted only by admins; assigned driver UID may only update `['available', 'lat', 'lng', 'updatedAt']`.
  - **Vehicles (`vehicles/{vehicleId}`)**: owner-scoped `get/list/create/update/delete` (`ownerId == request.auth.uid`), immutable `ownerId`/`createdAt`.
  - **Service requests (`requests/{requestId}`)**: create forces `status == 'searching'` and empty `assignedDriver*`; assigned drivers can only update `['status', 'driverLat', 'driverLng', 'updatedAt']` along `searching -> en_route -> awaiting_approval -> completed`; owners can only cancel while `searching`.
  - **Inspections (`inspections/{inspectionId}`)**: owner updates restricted to allowed quote fields and monotonic status `pending_approval -> approved -> paid`.
  - **Payments (`payments/{checkoutId}`)**: `checkoutId` validated against `^[a-zA-Z0-9_\-]{4,80}$`; owner cannot mutate `checkoutId`, `ownerId`, `orderId`, `amountDzd`, or any record already `paid`.
  - **Notifications (`notifications/{notificationId}`)**: create-only audit log (`allow update: if false`), `senderId == request.auth.uid`, masked phone only.
- [ ] **Run Firebase Console Rules Playground checks before shipping**
  - Test **Unauthenticated `get` / `list`** on `/vehicles/{id}`, `/requests/{id}`, `/users/{uid}/private/info` -> **Must Deny**.
  - Test **Authenticated verified user A** reading/updating **user B's** `/requests/{id}` or `/vehicles/{id}` -> **Must Deny**.
  - Test **Driver UID** transitioning `/requests/{id}` from `searching` -> `completed` (skipping steps) or editing `totalDzd` -> **Must Deny**; transitioning `searching` -> `en_route` with `updatedAt == request.time` -> **Must Allow**.
  - Test **Client write to `/admins/{uid}`** by a non-admin verified user -> **Must Deny**.
- [ ] **Verify Composite Indexes Status in Firebase Console -> Firestore -> Indexes**
  - Confirm all 7 composite indexes from `firestore.indexes.json` show status **Enabled** (wait until **Building** completes before smoke testing):
    - `vehicles`: `ownerId ASC, createdAt DESC`
    - `requests`: `ownerId ASC, createdAt DESC`
    - `requests`: `assignedDriverUid ASC, createdAt DESC`
    - `requests`: `status ASC, createdAt DESC`
    - `inspections`: `ownerId ASC, createdAt DESC`
    - `payments`: `ownerId ASC, createdAt DESC`
    - `notifications`: `senderId ASC, createdAt DESC`

---

## Phase 6 — Post-Deploy Smoke Test, Quotas & Alerts

- [ ] **Verify live App Check token exchange in Browser DevTools**
  - Open **Network** tab on the production URL -> confirm request to `https://content-firebaseappcheck.googleapis.com/v1/...:exchangeRecaptchaV3Token` returns `200 OK`.
  - Confirm Firestore network calls include the `X-Firebase-AppCheck` header and succeed without `Missing or insufficient permissions` or `App Check token is invalid`.
- [ ] **Test end-to-end authenticated user & admin flows**
  - `GET /api/health` returns `200 OK`.
  - Google Sign-In succeeds cleanly via popup.
  - Customer can create a vehicle, book a request (with Cloudinary photo URLs & `+213` phone), and view their own inspection/payment history.
  - Admin/dispatcher can view requests, assign drivers, and trigger alerts; non-admin customer cannot access admin views or another user's records.
- [ ] **Configure Billing & Quota Safeguards**
  - Set budget alerts (50% / 90% / 100%) in **Google Cloud Console -> Billing -> Budgets & alerts**.
  - Monitor **Firestore Usage** daily quotas and **reCAPTCHA v3 Enterprise / Standard** monthly assessment limits (`10,000` free/month on standard reCAPTCHA v3; upgrade/configure Cloud project billing if high traffic exceeds free thresholds).
