# HustleHub+

## Group members

- Kaveer Lala – ST10442012
- Imraan Moolla – ST10447631
- Takalani Nemuhuyuni – ST10440111
- Lofentse Moagi – ST10438345

## Video demonstration

<!-- Add the Part 3 YouTube link here -->

## Evidence

Screenshots of the tests, scans, logs and pipeline runs are in `docs/evidence/` and are linked in the sections they support.

HustleHub+ is built for INSY7314 (Information Systems 3D — Application Development Security). This README covers Part 3 of the POE.

## Overview

HustleHub+ lets **freelancers** list their services as gigs and lets **clients** browse and book them. Every booking creates a transaction record, and freelancers can see the income those bookings earn them, together with an estimate of the South African income tax they will owe. An **admin** role exists for moderation.

Part 3 added the SARS tax estimate on the income dashboard, two additional security features (account lockout and an admin audit trail), security headers on the frontend, centralised logging to Grafana Cloud, Docker containers for the API and the frontend, and a CI pipeline.

Three roles exist:

- **Client**: hires freelancers. Browses gigs, books them, and sees their own bookings and transactions.
- **Freelancer**: offers services. Creates, edits, pauses and deletes their own gigs, and sees the bookings they have received, their income and their tax estimate.
- **Admin**: moderation only. Lists users and all transactions, deletes any gig, reads the audit trail and unlocks locked accounts. An admin cannot use the client or freelancer routes (they get 403).

## Features by role

**Everyone**: can register, log in, browse active gigs (paginated), view a gig and view their own profile.

**Client**: can book a gig (the browser sends only the gig ID and optional notes, never a price), view My bookings and view their own transactions.

**Freelancer**: can create, edit, pause/resume and delete the gigs they created, view Bookings received, and view the Income dashboard (totals, monthly chart, top gigs, year picker, transactions table and the SARS tax estimate).

**Admin**: can view all users (no password hashes), view all transactions (names only, newest first, capped at 100), delete any gig, read the audit trail and unlock locked accounts.

## System architecture

HustleHub+ uses the MERN stack: a React client, an Express API and MongoDB Atlas. The API is split into layers, and each layer does one job:

```
server.js                entry point: security middleware, mounts the routers, starts HTTPS
  └── routes/             maps a URL + method to a middleware chain
        └── middleware/   runs before the controller: rejects bad input, bad tokens, wrong roles, too many requests
              └── controllers/  thin HTTP layer: reads req, calls a service, shapes the response
                    └── services/   the business logic for each feature
                          └── utils/    stateless helpers (hashing, JWT sign/verify, AppError, logger)
                          └── models/   Mongoose schemas, the only layer that talks to MongoDB
```

- `server.js` sets up Helmet, no-store caching, CORS, request logging, the JSON body parser, the sanitiser and the general rate limiter, mounts the routers, then adds the JSON 404 handler and the error handler. It is also the only file that knows about the transport, and that transport is always HTTPS.
- `routes/*.js` document the exact middleware order in front of each endpoint.
- `middleware/` files are guards. They either call `next()` or end the request with an error.
- Controllers stay light: they parse `req`, call a service, and turn the result or error into an HTTP response.
- Services hold the business rules (is this email taken, does this user own this gig, what does this booking cost). They take plain objects, throw `AppError`, and know nothing about `req` or `res`.
- Models are the only place the database is touched.

Controller to service to model is deliberate: every layer can be tested on its own, and new features (Part 2 added gigs, bookings, transactions, income and admin; Part 3 added tax, lockout and the audit trail) follow the same pattern.

## Request flow

**Middleware order in `server.js`:** Helmet, `Cache-Control: no-store` on `/api`, CORS, request logger, JSON parser (10 kb cap), sanitiser, general rate limiter, routes, JSON 404, error handler.

**Register** (`POST /api/auth/register`): `registerLimiter`, then `validateRegisterInput` (fields present, correct types, email shape, password rules, passwords match, role is `client` or `freelancer`). The service checks for a duplicate email (409), hashes the password with bcrypt and creates the user. Register only creates the account. The user then logs in, so a token is only ever stored after a real login.

**Login** (`POST /api/auth/login`): `loginLimiter`, then `validateLoginInput`, then the service checks the credentials and the account lockout. Any failure returns the same generic 401, so an attacker cannot tell whether an email exists or an account is locked.

**Protected routes**: `requireAuth` checks the `Authorization: Bearer <token>` header and verifies the JWT. `requireRole(...)` then checks the role stored in the signed token.

**Booking** (`POST /api/bookings`): `bookingLimiter`, `requireAuth`, `requireRole('client')`, `validateCreateBooking`, then the service. The service loads the **active** gig from the database and takes the price, freelancer and title from the gig, never from the request. It creates the booking and its transaction. If the transaction then fails, the booking is removed again.

**Errors**: services throw `AppError(status, message)` for expected failures. Everything else lands in `errorHandler.js`, which sends a generic 500 and never leaks stack traces or paths.

## Access control (role-based) and roles

| Endpoints | Public access | Client access | Freelancer access | Admin access |
|---|---|---|---|---|
| `GET /api/health` | yes | yes | yes | yes |
| `POST /api/auth/register`, `POST /api/auth/login` | yes (rate limited) | | | |
| `GET /api/auth/me` | | yes | yes | yes |
| `GET /api/gigs`, `GET /api/gigs/:id` | | yes | yes | yes |
| `GET /api/gigs/mine` | | 403 | yes | 403 |
| `POST /api/gigs` | | 403 | yes | 403 |
| `PUT /api/gigs/:id`, `DELETE /api/gigs/:id` | | 403 | yes (owner only) | 403 |
| `POST /api/bookings` | | yes | 403 | 403 |
| `GET /api/bookings/mine` | | yes | 403 | 403 |
| `GET /api/bookings/received` | | 403 | yes | 403 |
| `GET /api/transactions/mine` | | yes (own) | yes (own) | 403 |
| `GET /api/income/summary` | | 403 | yes (own) | 403 |
| `GET /api/admin/users`, `GET /api/admin/transactions` | | 403 | 403 | yes |
| `DELETE /api/admin/gigs/:id` | | 403 | 403 | yes |
| `GET /api/admin/audit`, `POST /api/admin/users/:id/unlock` | | 403 | 403 | yes |

Ownership rules:

- Gig update and delete look the gig up by `_id` **and** owner. If the gig exists but belongs to someone else, the API answers **404, not 403**. A 403 would confirm that the gig exists, so 404 gives an attacker nothing.
- Transactions and income are always filtered by the caller's own ID taken from the token, never from the request.
- The admin guard is applied once with `router.use(requireAuth, requireRole('admin'))`, so an admin route added later cannot skip it.
- `requireAuth` trusts a signed token for its 15-minute lifetime without a database lookup. This is acceptable here because the system has no user deletion or role change.

## Security measures

- **Passwords**: hashed with bcrypt (salted, slow by design). `passwordHash` is `select: false` on the schema and is stripped again in `toJSON`.
- **JWT**: signed and verified with `HS256` pinned on both sides, 15-minute expiry, and the payload is only `{ id, role }`. The secret comes from `JWT_SECRET` in `.env`. Expired, unsigned, tampered and `none`-algorithm tokens all return 401.
- **Roles**: users can only register as `client` or `freelancer`. Sending `admin` is rejected with 400. The admin account is created by a seed script from environment variables.
- **Input validation**: validators on every route that takes input, including `GET /:id` (strict 24-character hex IDs, checked before the database is touched) and pagination (page and limit must be whole numbers, limit capped at 50, page capped). Gig bodies are rebuilt from a whitelist of fields (`title`, `description`, `category`, `price`, `isActive`), so `freelancer`, `_id` and anything else a client sends is dropped. This prevents mass assignment.
- **Sanitiser**: custom middleware that removes keys starting with `$` or containing `.` (NoSQL injection), strips HTML from strings, blocks prototype pollution keys, and leaves passwords untouched.
- **Rate limiting** (`express-rate-limit`, values set in `.env.example`, in-memory store):

  | Limiter | Default | Applied to |
  |---|---|---|
  | General | 100 requests per 15 min | all `/api` routes |
  | Login | 5 failed attempts per 15 min (successful logins are not counted) | `POST /api/auth/login` |
  | Register | 10 per hour | `POST /api/auth/register` |
  | Booking | 20 per 15 min | `POST /api/bookings` (runs before auth, so unauthenticated hammering is throttled too) |

  When a limit is hit, the API returns 429 in the standard `{ success: false, message }` format with `RateLimit` headers.
- **Account lockout (Part 3)**: 5 failed logins in a row lock that account for 15 minutes, whichever IP addresses they come from. See Part 3: Additional security features below.
- **Helmet and CSP**: an explicit Content Security Policy for the API (restrictive defaults, `form-action`, `frame-ancestors 'none'`), HSTS, `no-referrer`, `nosniff`, and `X-Powered-By` removed.
- **Client security headers (added in Part 3)**: in Part 2 the headers came from the API only, so the page running in the browser had no policy of its own. The client now sends its own, built in `client/vite.config.js` and mirrored in `client/nginx.conf` for the container, so the policy holds in development, in preview and in production. `script-src` is strict in production and allows inline only in development, because the React Fast Refresh plugin injects an inline script. `style-src` allows inline in both modes, because React sets element style attributes for the dashboard progress bars; the trade-off is accepted because the client renders no user-supplied HTML and uses no `dangerouslySetInnerHTML`. The headers are delivered as real HTTP headers rather than a `<meta>` tag, because meta-tag CSP silently ignores `frame-ancestors`. `connect-src` is limited to the app's own origin and the API, so a compromised script cannot send data to a third-party host.
- **No-store**: `Cache-Control: no-store` on every `/api` response, so tokens and personal data are not cached.
- **CORS**: restricted to `CLIENT_ORIGIN`, methods `GET`, `POST`, `PUT` and `DELETE`, headers `Content-Type` and `Authorization`. No wildcard.
- **Body size**: JSON bodies are capped at 10 kb. Oversized bodies return 413.
- **Error handling**: malformed JSON returns 400, an oversized body 413, invalid IDs and validation errors 400, a duplicate key 409, an unknown route 404 (JSON, not HTML), and everything else a generic 500. Responses are always `{ success: false, message }`. The debug route `/api/force-error` was removed.
- **Login timing**: the login path does the same work whether or not the email exists or the account is locked, so response time does not reveal valid emails.
- **Data minimisation**: the public gig list shows the freelancer's name only. Admin lists and the audit trail never contain hashes. Transaction views show names only.
- **Contact sharing rule (deliberate)**: when a booking exists, the two parties can see each other's email so they can arrange the work. The client sees the freelancer's email on My bookings, the freelancer sees the client's email on Bookings received, and a gig's owner sees the emails of clients who booked it. Gig detail shows the freelancer's email only to a client who has booked that gig. Nobody else sees an email.
- **Booking history protection**: a freelancer cannot delete a gig that has bookings (409). They can pause it instead (`isActive: false`). Only an admin can delete a booked gig, and bookings and transactions keep a snapshot of the gig title, so history survives.
- **HTTPS is mandatory**: see below.
- **Secrets**: only in `.env`, which is git-ignored together with `*.pem`, `*.key` and `*.crt`. `.env.example` holds placeholders only.
- **Database**: MongoDB Atlas with a least-privilege database user (`readWrite` on the application database only) and an IP allowlist with no `0.0.0.0/0` entry.

### HTTPS

The API only runs over HTTPS. The Part 1 `USE_HTTPS` toggle and its HTTP fallback were removed. If the certificate or key is missing, the server prints a clear message and exits instead of serving plain HTTP. HTTPS matters because the token, the credentials and every request body travel over the connection, and without TLS anyone on the same network could read them.

## Part 3: Additional security features

Part 3 adds two security features beyond the minimum requirements. Both are functional, tested in Postman, logged through the Winston logger (and so to Grafana), and they work together: the lockout feature records each lockout in the audit trail, and an admin uses the audit trail to find and unlock locked accounts.

### Feature 1: Account lockout after repeated failed logins

**The problem it solves.** The login rate limiter from Part 2 counts failed attempts **per IP address**. An attacker who spreads guesses over many IP addresses (a botnet or rotating proxies) never hits that limit and can keep guessing one account's password. Account lockout counts failed attempts **per account**, whichever IP they come from, so the two controls together cover both kinds of attack.

**How it works**

| Step | Behaviour |
|---|---|
| Wrong password | `failedLoginAttempts` on the user goes up by one. MongoDB `$inc` is atomic, so parallel guesses cannot slip past the limit together. |
| 5th wrong password in a row | The account is locked for 15 minutes (`lockUntil`), and the counter goes back to zero. A warning is logged (`auth.account_locked`) and an audit entry is written. |
| Any login while locked | Refused, **even with the correct password**. Extra guesses do not extend the lock, so an attacker cannot keep a victim locked out forever by guessing. |
| Lock expires | The user gets a fresh set of 5 attempts. |
| Successful login | The counter and any expired lock are cleared. |
| Admin unlock | `POST /api/admin/users/:id/unlock` clears the lock straight away (audited). |

Both limits come from `.env` (`LOCKOUT_MAX_ATTEMPTS=5`, `LOCKOUT_DURATION_MS=900000`).

**Design decisions**

- **No account enumeration.** A locked account returns the same `401 Invalid email or password` as a wrong password or an unknown email. A different status code (such as 423 Locked) would let an attacker find registered emails by failing 5 times and checking whether the 6th answer changes. The real reason (`invalid_credentials` or `account_locked`) is written to the log only.
- **Equal timing.** bcrypt still runs for a locked account, and the unknown-email path performs a matching database write. A locked or unknown account therefore does not answer noticeably faster than a real one.
- **Fields never leak.** `failedLoginAttempts` and `lockUntil` are `select: false` on the schema and are removed again in `toJSON`, the same two-layer protection as `passwordHash`.
- **Trade-off.** Lockout lets an attacker who knows a victim's email lock that account on purpose (denial of service). The impact is limited because the lock lasts only 15 minutes, extra guesses do not extend it, an admin can unlock it, and every lockout appears in the audit trail and in Grafana.

**Files:** `api/models/User.js`, `api/services/authService.js`, `api/controllers/authController.js`

**Tests:** `api/services/__tests__/authService.lockout.test.js` (8 Jest unit tests, run by `npm test` in `api`, no database needed): the counter, the lock on the 5th failure, the correct password refused while locked with the same generic 401, the lock not being extended by more guesses, expiry, and unknown emails getting the identical response.

### Feature 2: Admin audit trail

**The problem it solves.** The admin is the most powerful role: it can see every user and every transaction and can delete any gig. Without a record of what admins do, a misused or stolen admin account leaves no trace. The audit trail records **who did what, to what, when and from where** for every admin action and every account lockout.

**What is recorded**

| Action | When |
|---|---|
| `auth.account_locked` | An account is locked automatically (actor: `system`) |
| `admin.users_viewed` | An admin lists users |
| `admin.transactions_viewed` | An admin lists transactions |
| `admin.gig_deleted` | An admin deletes a gig (a snapshot of the title and owner is kept, because the gig no longer exists) |
| `admin.user_unlocked` | An admin unlocks an account |
| `admin.audit_viewed` | An admin reads the audit trail itself |

Each entry stores the action, the actor (taken from the verified JWT, never from the request body), the actor's role, the target type and ID, the IP address, a small `details` object and the time.

**Reading it:** `GET /api/admin/audit?page=1&limit=20&action=auth.account_locked`, admin only, newest first. `limit` is capped at 50, `action` must be one of the actions above, and unknown query parameters are rejected with 400. Actors are shown by name only.

**Design decisions**

- **Append-only.** Mongoose hooks on the `AuditLog` model reject every update and delete, and there is no route to edit or remove an entry. An audit trail that can be edited cannot be trusted.
- **Two copies.** Each entry is also written to the Winston logger as `audit.<action>` and sent on to Grafana Cloud. Even someone with direct database access cannot quietly remove the evidence.
- **Recorded after success.** The entry is written only after the action has succeeded, so the trail shows what actually happened, not what was attempted.
- **Never breaks the request.** If writing the audit entry fails, the failure is logged as an error (`audit.write_failed`) instead of turning the admin's request into a 500.
- **Protected by the existing admin guard.** The new routes sit in `adminRoutes.js` behind `router.use(requireAuth, requireRole('admin'))`, so clients and freelancers get 403.

**Files:** `api/models/AuditLog.js`, `api/services/auditService.js`, `api/middleware/validateAdminInput.js`, `api/controllers/adminController.js`, `api/services/adminService.js`, `api/routes/adminRoutes.js`

### New endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/api/admin/audit` | admin. `page`, `limit` (max 50), `action`. Newest first |
| POST | `/api/admin/users/:id/unlock` | admin. Clears a lockout. 400 bad ID, 404 unknown user |

### Testing the features

`postman/HustleHub-Part3-Security.postman_collection.json` (25 requests) covers: 5 wrong passwords lock the account; the correct password is refused while locked with the identical generic 401; an unknown email gets the same response; the lockout appears in the audit trail with actor `system`; 401 without a token and 403 for a client on the audit and unlock routes; 400 for a bad limit, an unknown action, an unknown query parameter and a malformed ID; 404 for an unknown user; the admin unlock works and the user can log in again; the unlock is audited with the admin's name and no email; viewing users is audited.

Restart the API with `LOGIN_RATE_LIMIT_MAX=20` before this run. The collection makes 7 failed logins from one IP, and the default per-IP limit of 5 would answer 429 before the lockout can be shown. Like the existing admin run, run it with the CLI reporter only so admin credentials never land in a saved report.

### Evidence: lockout and audit trail

The screenshots below follow one test run from start to finish: a client is locked out, an admin finds the lockout in the audit trail and unlocks the account, and the client logs in again.

![Figure 1: Registering a client for the lockout test](docs/evidence/part3/fig1-register-lock-test-user.png)

*Figure 1: Registering a client for the lockout test.*

A test client, `locktest1@example.com`, is registered through `POST /api/auth/register` and the API answers **201 Created**. This account is used for every lockout and unlock test that follows.

![Figure 2: Account locking after 5 attempts of logging in with incorrect credentials](docs/evidence/part3/fig2-lockout-generic-401.png)

*Figure 2: Account locking after 5 attempts of logging in with incorrect credentials.*

A wrong password returns the generic **401 `Invalid email or password`**. The terminal shows what the client cannot see: after the fifth failure the next attempt is logged as `auth.login.failed` with `reason: account_locked`. The client still receives the identical message, so the lockout cannot be used to discover which emails are registered.

![Figure 3: Testing the new admin audit trail with the admin's token](docs/evidence/part3/fig3-audit-trail-first-view.png)

*Figure 3: Testing the new admin audit trail with the admin's token.*

Logged in as the admin, `GET /api/admin/audit` returns **200** with an empty list, because nothing had been recorded yet. The terminal shows the view itself being recorded as `audit.admin.audit_viewed`, which proves every admin action is written to the trail and mirrored to the logger.

![Figure 4: The admin unlocking the locked client's account](docs/evidence/part3/fig4-admin-unlock.png)

*Figure 4: The admin unlocking the locked client's account.*

Using the admin's bearer token, `POST /api/admin/users/:id/unlock` returns **200 `Account unlocked`**. The returned user object contains no `passwordHash`, `lockUntil` or `failedLoginAttempts`, so the lockout state never leaves the server.

![Figure 5: The login rate limit reached while testing](docs/evidence/part3/fig5-login-rate-limit-429.png)

*Figure 5: The login rate limit reached while testing.*

After repeated failed logins from the same machine, the Part 2 login rate limiter answers **429 Too Many Requests**. This shows the two layers working together: the rate limiter stops one IP address making many attempts, and the account lockout protects each account from attempts spread across many IP addresses.

![Figure 6: The test client logging in successfully after the account was unlocked](docs/evidence/part3/fig6-login-after-unlock.png)

*Figure 6: The test client logging in successfully after the account was unlocked.*

After the admin unlock, the client logs in with the correct password and receives **200 `Login successful`** with a token. The unlock restores access straight away, without waiting for the 15-minute lock to expire.

![Figure 7: The updated admin audit trail](docs/evidence/part3/fig7-audit-trail-updated.png)

*Figure 7: The updated admin audit trail.*

The audit trail now holds four entries, newest first: the admin unlock (`wasLocked: true`), the automatic lockout recorded with `actorRole: system` and no human actor, an earlier unlock correctly recorded as `wasLocked: false`, and the first audit view. Actors appear by name only, with no email or password hash.

## Part 3: Tax estimation and the income dashboard

Freelancers are responsible for their own tax, so the income dashboard now shows an estimate alongside what they have earned.

### The tax year

South African income tax runs **1 March to the end of February**, not January to December. Earnings are scoped to that window by `api/utils/taxYear.js`, which turns any date into the tax year containing it. The window is inclusive of the start and exclusive of the end, so a transaction at exactly midnight on 1 March belongs to the new tax year and not to both. All dates are handled in UTC, so the boundary does not move with the server's timezone.

This matters because the dashboard's year picker is a **calendar** year and the two do not line up. The tax card is therefore labelled with its own tax year and date range, so the difference is visible rather than confusing.

### The calculation

`api/services/taxService.js` applies the SARS table for the 2026/2027 tax year. South African income tax is progressive: income is taxed in bands rather than all at one rate, and SARS publishes a base amount for each band, being the tax already owed on everything below it.

1. Find the band the annual income falls into.
2. Take that band's base amount.
3. Add the band's rate applied to the income above the band's floor.
4. Subtract the primary rebate of R17 820, which every taxpayer receives.
5. Floor the result at zero, because a rebate cannot produce a refund.

The R99 000 tax threshold is not a separate rule. R99 000 at 18% is exactly R17 820, the same amount as the rebate, so anyone earning below it calculates to zero. The 65-and-over and 75-and-over thresholds follow from their larger rebates in the same way. Age-based rebates are implemented, but the platform does not collect a date of birth, so the primary rebate is applied by default.

**Worked example, verified against the published table.** A freelancer earning **R387 000** falls in the R383 101 – R530 200 band. R79 998 base, plus 31% of the R3 900 above the band floor, gives R81 207 before rebates. Less the R17 820 primary rebate leaves **R63 387**, an effective rate of 16.38% against a marginal rate of 31%.

### Security decisions

- **The calculation runs on the server.** The browser receives figures and renders them. If the client did the arithmetic, anyone could change their own tax figure in the developer console. A frontend test asserts this by feeding the component a deliberately incorrect figure and checking that the page displays that figure rather than recalculating it.
- **Earnings are scoped by the token.** Transactions are selected using the identifier inside the signed JWT, never from a URL or request parameter, so there is nothing for a caller to tamper with.
- **The disclaimer is sent by the API.** It travels with the figures rather than living in the component, so it cannot be dropped in a later refactor.
- **Only completed transactions count**, each created by a real booking at the gig's price as held in the database.

### What the dashboard shows

Gross earnings for the tax year, estimated tax, estimated take-home and the effective rate, with a take-home against tax split bar. Below that, the calculation broken down step by step using the viewer's own figures, and the full band table for the year with their band marked.

The band table is sent by the API from the same constant the calculation uses, so the explanation cannot drift away from the figure above it, and a future Budget change is a one-place edit.

The estimate deliberately excludes business expense deductions, retirement annuity contributions, medical aid tax credits and income earned outside HustleHub+. All of these would reduce the amount owed, so the figure is an upper bound rather than an assessment. This is stated on screen.

### Files and tests

`api/services/taxService.js`, `api/utils/taxYear.js`, `api/services/incomeService.js`, `client/src/pages/freelancer/IncomePage.jsx`

**44 unit tests** across `taxService` (30) and `taxYear` (14), run by `npm test` in `api`. Every expected value is hand-calculated from the SARS table rather than generated from the code, so the tests check the implementation instead of agreeing with it. Coverage includes all seven bands, both edges of the tax threshold, the three age rebate bands, rounding, invalid input, and the February to March tax-year boundary including a leap year.

**Source:** South African Revenue Service, *Rates of Tax for Individuals*, https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/

## Logging and monitoring

The API uses Winston to write structured JSON logs, which are sent to Grafana Cloud through a custom OTLP transport, as taught in the module, and are also printed to the console. Grafana logging only switches on when `GRAFANA_OTLP_LOGS_URL`, `GRAFANA_INSTANCE_ID` and `GRAFANA_API_KEY` are set, so the app and the CI pipeline still run without it.

### What is logged

| Event | When it is logged |
|---|---|
| `auth.login.success` / `auth.login.failed` | Every login attempt, with the user ID on success and the reason on failure |
| `auth.account_locked` | An account is locked after repeated failed logins |
| `security.access_denied` | A request has a missing or invalid token, or the wrong role |
| `security.rate_limited` | A rate limiter returns 429 |
| `booking.created` / `transaction.created` | A booking and its transaction are recorded |
| `audit.*` | Admin actions such as viewing users, deleting gigs and unlocking accounts |
| `http.request` | Every request, with method, path, status code and duration |
| `error.unhandled` | Errors, with a stack trace only for 5xx server errors |

### Why it matters

These logs let us monitor the health of HustleHub+ and spot attacks as they happen. A burst of `auth.login.failed` or `security.rate_limited` events points to a brute-force attempt, while repeated `security.access_denied` events show someone probing routes their role does not allow. Booking and transaction logs give an audit trail for the financial side of the platform, and error logs with status codes and durations help us find and fix problems quickly.

### What is never logged

Passwords, tokens, `Authorization` headers, email addresses and request bodies are never logged, and the logger also redacts any sensitive key names automatically. Query strings are left out of logged paths, so a token sent in a URL is never stored. Stack traces are only recorded for server errors, so client errors do not reveal internal file paths.

### Configuration

Every environment variable the app uses is listed in `api/.env.example` with a safe placeholder or default, including the database, JWT, HTTPS certificate paths, rate limits, account lockout, admin seeding, logging level and the optional Grafana settings. The real `.env` is git-ignored and never copied into the Docker images.

**Evidence:** Grafana Cloud screenshots of the log overview, the structured log events, and security events filtered by event type.

## CI/CD pipeline

### Docker job

The CI pipeline includes a Docker job that generates a throwaway certificate and `.env`, builds both images, starts the full stack with a temporary MongoDB container, checks both containers respond, and runs the main Newman suite of 83 requests and 388 assertions against the running containers. If a build, a health check or any test fails, the job fails. Rate limits are raised only for the main Newman run, so the dedicated rate-limit suite still tests the default limits.

**Evidence:** GitHub Actions CI run #23 with all jobs passing, including the Docker job, and the Docker job log showing 388 of 388 Newman assertions passing against the containers.

## Security review

This section explains how HustleHub+ defends against the common web application threats named in the brief (injection, cross-site scripting, authentication weaknesses and broken access control), plus misconfiguration, data exposure and logging. Each threat is mapped to the control that stops it, the **file that implements that control**, and the test that proves it. Categories follow the OWASP Top 10 (2021) (OWASP Foundation, 2021).

Defence in depth is the guiding rule: no threat depends on a single control. For example, a NoSQL injection payload is stripped by the sanitiser, rejected by the validators, and could not change a query's meaning anyway because Mongoose casts values to the schema types.

### 1. Injection (OWASP A03)

| Threat (how it would be attempted here) | Control | Implemented in | Proof |
|---|---|---|---|
| **NoSQL operator injection**, e.g. logging in with `{"email": {"$ne": null}}` to match any user | Every key starting with `$` or containing `.` is deleted from the body, params and query before any route runs. Validators then require plain strings. | `api/middleware/sanitize.js` (`isUnsafeKey`), `api/middleware/validateAuthInput.js`, mounted in `api/server.js` | Postman injection tests (main collection) |
| **Prototype pollution**, e.g. a body containing `__proto__` or `constructor` | These keys are on a block list and removed at every level of the object | `api/middleware/sanitize.js` (`BLOCKED_KEYS`) | Postman injection tests |
| **Malformed or invalid IDs** used to crash queries or probe the database | Strict 24-character hex check before the database is touched. Anything that still fails to cast is turned into a generic 400. | `api/middleware/validateGigInput.js` (`validateGigId`), `api/middleware/validateAdminInput.js` (`validateUserId`), `api/middleware/errorHandler.js` (`CastError`) | Postman: malformed ID returns 400 |
| **Mass assignment**, e.g. sending `freelancer`, `_id` or `price` fields the client should not control | Gig bodies are rebuilt from a whitelist (`title`, `description`, `category`, `price`, `isActive`). A booking takes its price, freelancer and title from the gig in the database, never from the request. | `api/middleware/validateGigInput.js`, `api/services/bookingService.js` | Postman: extra body fields are dropped |
| **Resource exhaustion** through huge or deeply nested JSON | Bodies capped at 10 kb (413). The sanitiser drops anything nested deeper than 10 levels. Audit and gig list `limit` capped at 50. | `api/server.js` (`express.json({ limit: '10kb' })`), `api/middleware/sanitize.js` (`MAX_DEPTH`), `api/middleware/validateAdminInput.js` | Postman: oversized body returns 413 |

### 2. Cross-site scripting (OWASP A03)

| Threat | Control | Implemented in | Proof |
|---|---|---|---|
| **Stored XSS**: a freelancer puts `<script>` in a gig title or description that clients then view | HTML tags are stripped from every string on the way in (password fields are left untouched so they are not altered). | `api/middleware/sanitize.js` (`cleanString`) | Manual check: script injection in gig fields is stored as plain text |
| **XSS through rendering** | React escapes all rendered text by default. The client uses no `dangerouslySetInnerHTML` or `innerHTML`. | `client/src` | Code review |
| **Injected script running at all** | **Both tiers send a Content Security Policy.** The API's (Helmet): `default-src 'self'`, `script-src 'self'`, `object-src 'none'`. The client's own, added in Part 3: `default-src 'self'`, `script-src 'self'` in production (inline is allowed only in development, for React Fast Refresh), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. Anything not listed is blocked by default. `nosniff` on both stops a browser treating a response as script. | `api/config/security.js` (`helmetOptions`), `client/vite.config.js` (`contentSecurityPolicy`), `client/nginx.conf` | ZAP scan (API). Chrome DevTools: the document response carries the client policy |
| **Clickjacking** (the app framed by a malicious site) | `frame-ancestors 'none'` on both tiers, plus `X-Frame-Options: DENY` on the client. The client policy is sent as a real HTTP header, not a `<meta>` tag, because a meta-tag CSP silently ignores `frame-ancestors`. | `api/config/security.js`, `client/vite.config.js`, `client/nginx.conf` | ZAP scan, Chrome DevTools |
| **Stolen data sent to an attacker's server** (exfiltration by an injected script) | The client's `connect-src` allows only the app's own origin and the API. The API origin is read from `VITE_API_URL` rather than hardcoded, so a deployed build allows only the deployed API. | `client/vite.config.js` | Chrome DevTools |
| **Impact of a successful XSS** (token theft) | The JWT is in `sessionStorage` (cleared when the tab closes) and expires after 15 minutes, which limits the damage window. | `client/src`, `api/utils/generateToken.js` | Code review |

### 3. Authentication weaknesses (OWASP A07 and A02)

| Threat | Control | Implemented in | Proof |
|---|---|---|---|
| **Stolen database exposes passwords** | Passwords hashed with bcrypt (salted, deliberately slow). `passwordHash` is `select: false` and stripped again in `toJSON`. | `api/utils/hashpassword.js`, `api/models/User.js` | Admin users list contains no hashes |
| **Brute force from one IP** | Login rate limiter: 5 failed attempts per 15 minutes per IP (successful logins not counted). Returns 429. | `api/middleware/rateLimiter.js` (`loginLimiter`), `api/routes/authRoutes.js` | Postman rate-limit collection |
| **Distributed brute force on one account** (many IPs, one victim) | **Account lockout (Part 3):** 5 wrong passwords in a row lock the account for 15 minutes, whichever IPs they came from. Even the correct password is refused while locked. | `api/services/authService.js` (`recordFailedAttempt`), `api/models/User.js` | Jest: `authService.lockout.test.js` (8 tests). Postman: Part 3 security collection |
| **Account enumeration** (finding out which emails are registered) | No such user, wrong password and locked account all return the identical `401 Invalid email or password`. A dummy bcrypt comparison and a matching database write keep response times the same. | `api/services/authService.js` (`loginFailed`, `DUMMY_HASH`) | Jest: unknown email gets the identical response. Postman |
| **Forged or tampered tokens** | JWT signed and verified with HS256 pinned on both sides (so `alg: none` is rejected), secret from `.env`, 15-minute expiry, payload only `{ id, role }`. Only the `Bearer` scheme is accepted, and a missing token and a bad token both give a 401 without saying which. | `api/utils/generateToken.js`, `api/middleware/requireAuth.js` | Postman: expired, tampered and `none` tokens return 401 |
| **Credentials or tokens read in transit** | HTTPS is mandatory: the server refuses to start without a certificate, and there is no HTTP fallback. HSTS for one year. | `api/server.js`, `api/config/security.js` (`strictTransportSecurity`) | Server exits if the certificate is missing |
| **Registering as admin** | Only `client` or `freelancer` can be registered (400 otherwise). The admin account is created only by a seed script from environment variables. | `api/middleware/validateAuthInput.js`, `api/services/authService.js` (`registerUser`) | Postman: `role: admin` returns 400 |

### 4. Broken access control (OWASP A01)

| Threat | Control | Implemented in | Proof |
|---|---|---|---|
| **Using protected routes without logging in** | `requireAuth` returns 401 unless a valid token is present, and logs the attempt as `security.access_denied`. | `api/middleware/requireAuth.js` | Postman: missing token returns 401 |
| **Using another role's routes** (client creating gigs, freelancer booking, anyone on admin routes) | `requireRole` returns a generic 403 and logs it. If `requireAuth` was ever left out, it fails closed with 401 instead of letting the request through. | `api/middleware/requireRole.js` | Postman: wrong-role tests return 403 |
| **A new admin route added without protection** | The admin guard is applied once to the whole router, so every route added later is covered automatically. | `api/routes/adminRoutes.js` (`router.use(requireAuth, requireRole('admin'))`) | Postman: client on audit/unlock returns 403 |
| **Editing or deleting another freelancer's gig** (IDOR) | Gigs are looked up by `_id` **and** owner. Someone else's gig returns 404, not 403, so its existence is not confirmed. | `api/services/gigService.js` | Postman: foreign gig returns 404 |
| **Reading other users' bookings, transactions or income** | Always filtered by the caller's ID from the verified token, never from the request. | `api/services/bookingService.js`, `api/services/transactionService.js`, `api/services/incomeService.js` | Postman |
| **Changing the price of a booking** | The price comes from the gig in the database. The client sends only `gigId` and `notes`. | `api/services/bookingService.js` | Postman / frontend tests |
| **Editing the role in the browser** | Frontend role checks are for display only. The backend checks the role in the signed token on every request. | `api/middleware/requireRole.js` | Manual check |
| **Cross-site request forgery** | The token is sent in the `Authorization` header, not a cookie, so a browser never attaches it to a forged request automatically. CORS allows only `CLIENT_ORIGIN`. | `api/middleware/requireAuth.js`, `api/server.js` (CORS) | Code review |
| **Misuse of admin power** | **Admin audit trail (Part 3):** every admin action is recorded (who, what, target, IP, time) in an append-only collection and mirrored to Grafana. | `api/models/AuditLog.js`, `api/services/auditService.js`, `api/controllers/adminController.js` | Postman: Part 3 security collection |

### 5. Misconfiguration, data exposure and logging (OWASP A05, A02, A09, A06)

| Threat | Control | Implemented in |
|---|---|---|
| **Error messages leaking internals** (stack traces, paths, query details) | One central error handler. Unknown errors become a generic 500. Parser, cast, validation and duplicate-key errors get fixed safe messages, because their original text echoes user input. Details are logged on the server only. | `api/middleware/errorHandler.js` |
| **Sensitive data leaking into logs** | The logger automatically redacts any key that looks like a password, token, secret, cookie or `Authorization` header. Request bodies and email addresses are never logged, and query strings are stripped from logged paths, so a token sent in a URL is never stored. | `api/utils/logger.js` (`redactValue`), `api/middleware/requestLogger.js`, `api/utils/logPath.js` |
| **Missing security headers / framework fingerprinting** | API: Helmet (CSP, HSTS, `no-referrer`, `nosniff`, cross-origin resource policy), with `X-Powered-By` disabled. Client: its own CSP, `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, and a `Permissions-Policy` that turns off camera, microphone and geolocation. | `api/config/security.js`, `api/server.js`, `client/vite.config.js`, `client/nginx.conf` |
| **Sensitive responses cached** | `Cache-Control: no-store` on every `/api` response | `api/config/security.js` (`noStore`) |
| **Other websites calling the API from a browser** | CORS restricted to `CLIENT_ORIGIN`, named methods and headers only, no wildcard | `api/server.js` |
| **Secrets in the repository or the Docker images** | Secrets only in `.env`, git-ignored with `*.pem`, `*.key` and `*.crt`. `.env.example` holds placeholders. The images contain no secrets or certificates: `.dockerignore` keeps them out, `.env` is passed in at runtime and the certificates are mounted read-only. | `.gitignore`, `api/.env.example`, `api/.dockerignore`, `compose.yml` |
| **A compromised container** | Both containers run as non-root users (the API as the `node` user, the frontend on an unprivileged nginx), and the API image holds production dependencies only, which limits what an attacker could do from inside. | `api/Dockerfile`, `client/Dockerfile` |
| **Database reachable or over-privileged** | MongoDB Atlas user with `readWrite` on the app database only. IP allowlist with no `0.0.0.0/0` entry. | MongoDB Atlas configuration |
| **Too much personal data returned** | Names only in public gig lists, admin transaction lists and the audit trail. Hashes and lockout fields never returned. | `api/models/User.js` (`toJSON`), `api/services/adminService.js`, `api/services/auditService.js` |
| **Attacks going unnoticed** (A09) | Structured Winston logs for logins, lockouts, access denials, rate-limit hits, bookings, transactions and errors, shipped to Grafana Cloud. A burst of failed logins or `security.rate_limited` events points to brute force, and repeated `security.access_denied` events show route probing. | `api/utils/logger.js` with Grafana Cloud, `api/middleware/requestLogger.js` |
| **Known-vulnerable dependencies** (A06) | `npm audit` findings in `body-parser`, `qs` and `ip-address` were patched, bringing the production audit back to 0 vulnerabilities. `npm audit` and static analysis run in the CI pipeline. | `api/package-lock.json`, `.github/workflows/` |

### Residual risks and accepted trade-offs

No system is risk-free. These are the known limits and why they are accepted for this application:

- **Tokens cannot be revoked early.** `requireAuth` trusts a signed token for its 15-minute life without a database lookup, so a stolen token works until it expires, and locking an account does not end a session that is already open. Accepted because the lifetime is short and the system has no user deletion or role changes. A refresh-token design with a server-side denylist would remove this.
- **`sessionStorage` is readable by script.** If an XSS flaw were ever found, the token could be read. Mitigated by input sanitising, React's escaping, the CSP on both tiers and the 15-minute expiry.
- **The client CSP allows inline styles.** `style-src` includes `'unsafe-inline'` because React sets `style` attributes for the income and tax progress bars, and removing it would break the dashboard. Accepted because the client renders no user-supplied HTML and uses no `dangerouslySetInnerHTML`. Inline *scripts* are blocked in production.
- **Lockout can be abused for denial of service.** Someone who knows a victim's email can lock that account for 15 minutes. Mitigated because extra guesses do not extend the lock, an admin can unlock it, and every lockout appears in the audit trail and in Grafana.
- **Rate limits are in memory.** They reset when the API restarts and are not shared between multiple API instances. A shared store such as Redis would be needed before scaling out.
- **Development-only dependency findings.** `npm audit` reports issues in Newman's dependency tree. They are not shipped to production and are used only when running tests.
- **Self-signed certificate.** Used for local development only. A production deployment would use a certificate from a trusted authority.

## Frontend

React (Vite) client in `/client`, talking to the real API only (the Part 2 mock data was removed).

- Register (then redirected to log in) and login, with client-side validation and friendly messages.
- Role-aware navbar and protected routes, with Access denied and Not found pages.
- Browse gigs (paginated), gig detail, and freelancer create/edit/pause/delete with a themed confirm dialog.
- Booking sends only `gigId` and `notes`. The Book button is disabled while the request is in flight.
- My bookings (client), Bookings received (freelancer), My profile.
- Income dashboard: totals, monthly chart (hand-built SVG), top gigs, year picker, transactions table with filters, and a SARS tax estimate for the current tax year with a collapsible breakdown of how it was calculated.
- Automatic logout on 401, and friendly messages for 429 and 5xx. Raw server errors are never shown.
- React escapes rendered text by default. The client uses no `dangerouslySetInnerHTML` or `innerHTML`.

**Token storage trade-off:** the JWT is kept in `sessionStorage`, not `localStorage`, so it disappears when the tab closes. `sessionStorage` is readable by scripts if XSS ever happens, which is why output escaping, the backend sanitiser and the CSP all exist. Role checks in the frontend are only for user experience. **The backend enforces access on every request.** A role edited in `sessionStorage` is corrected by `GET /api/auth/me` and cannot change what the API allows.

## How to run

Requirements: Node 24, npm, and a MongoDB database (Atlas, or a local MongoDB). Docker is optional (see step 3).

### 1. Backend

From the `api` folder:

```bash
npm install
```

Create `api/.env` by copying `api/.env.example` and filling in real values. Never commit `.env`. The variables are:

```
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=<your MongoDB connection string, ending in /hustlehub>
JWT_SECRET=<a long random string>
JWT_EXPIRES_IN=15m
DNS_SERVERS=                # optional, for networks that block Atlas DNS
SSL_KEY_PATH=               # optional, default api/certs/localhost-key.pem
SSL_CERT_PATH=              # optional, default api/certs/localhost-cert.pem
RATE_LIMIT_*                # general, login, register and booking limits (see .env.example)
LOCKOUT_MAX_ATTEMPTS=5      # failed logins before an account is locked
LOCKOUT_DURATION_MS=900000  # lock length (15 minutes)
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<at least 12 characters>
ADMIN_FULL_NAME=<admin name>
LOG_LEVEL=info
GRAFANA_OTLP_LOGS_URL=      # optional, leave all three empty to log to the console only
GRAFANA_INSTANCE_ID=
GRAFANA_API_KEY=
```

**Database:** use a MongoDB Atlas cluster, or a local MongoDB, for example `MONGO_URI=mongodb://127.0.0.1:27017/hustlehub`. The server exits if `MONGO_URI` is missing or unreachable.

**Certificate (required):** generate a self-signed certificate for localhost, for example with OpenSSL, from the repo root:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=localhost" -keyout api/certs/localhost-key.pem -out api/certs/localhost-cert.pem
```

(On Windows, Git for Windows ships `openssl.exe`. `mkcert` also works.)

**Create the admin account (once):** from `api`:

```bash
npm run seed:admin
```

**Start the API:** from `api`:

```bash
npm run dev
```

You should see `HustleHub+ API listening on https://localhost:4000`. Check `GET https://localhost:4000/api/health`.

### 2. Frontend

From the `client` folder:

```bash
npm install
npm run dev
```

Optionally copy `client/.env.example` to `client/.env` and set `VITE_API_URL` (default `https://localhost:4000/api`). The client runs on `http://localhost:5173`.

**Accept the self-signed certificate first:** open `https://localhost:4000/api/health` in the browser once and accept the warning. Until then the browser blocks the frontend's requests to the API. The warning appears only because the certificate is self-signed.

Note: security headers are sent by **both tiers**. The API sends its own Helmet and CSP configuration. The client sends a Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, X-Frame-Options and Permissions-Policy of its own, built in `client/vite.config.js` for the development and preview servers and mirrored in `client/nginx.conf` for the container.

### 3. Running with Docker

The API and the React frontend each run in their own container, and Docker Compose starts them together.

1. Copy `api/.env.example` to `api/.env` and fill in the values.
2. Create a local certificate, because the API only runs over HTTPS:

   ```bash
   openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=localhost" -keyout api/certs/localhost-key.pem -out api/certs/localhost-cert.pem
   ```

3. Start the stack from the repository root, then check it:

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

   The frontend runs at `http://localhost:5173` and the API at `https://localhost:4000/api`. Both containers report `healthy` once they are ready.

4. View the API logs with `docker compose logs -f api`, and stop the stack with `docker compose down`.

**Offline, without MongoDB Atlas:** set `MONGO_URI=mongodb://mongo:27017/hustlehub` in `api/.env`, then start the stack with `docker compose --profile local-db up --build -d`. This adds a MongoDB container.

**How the images are built.** The API image is built on `node:24-alpine` with production dependencies only and runs as the non-root `node` user. The image contains no secrets or certificates: `.env` is passed in at runtime and the certificates are mounted read-only, so HTTPS stays mandatory inside the container. The frontend is built in a separate stage and served by an unprivileged nginx with the same Content Security Policy and security headers as development. Both containers have health checks, so Compose only starts the frontend once the API is healthy.

**Evidence:** `docker compose ps` showing both containers running and healthy.

## API reference

Success responses are `{ success: true, ...data }`. Failures are `{ success: false, message }`.

Status codes: `400` validation, `401` missing or bad token (and every failed login), `403` wrong role, `404` not found or not yours, `409` duplicate or protected from deletion, `413` body too large, `429` rate limited, `500` generic.

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register` | body: `fullName`, `email`, `password`, `confirmPassword`, `role` (`client` or `freelancer`) |
| POST | `/api/auth/login` | body: `email`, `password`. Returns a token |
| GET | `/api/auth/me` | current user's profile |
| GET | `/api/gigs` | active gigs, paginated (`page`, `limit`, max 50) |
| GET | `/api/gigs/mine` | freelancer's own gigs |
| GET | `/api/gigs/:id` | one gig |
| POST | `/api/gigs` | freelancer. `title`, `description`, `category`, `price` |
| PUT | `/api/gigs/:id` | freelancer, owner only. Any of the editable fields, including `isActive` |
| DELETE | `/api/gigs/:id` | freelancer, owner only. 409 if the gig has bookings |
| POST | `/api/bookings` | client. body: `gigId`, optional `notes` (max 500). Creates booking and transaction |
| GET | `/api/bookings/mine` | client's bookings |
| GET | `/api/bookings/received` | freelancer's received bookings |
| GET | `/api/transactions/mine` | caller's own transactions |
| GET | `/api/income/summary` | freelancer. Lifetime income totals, per-gig breakdown, and a tax estimate for the current SA tax year |
| GET | `/api/admin/users` | admin. Max 100, no hashes |
| GET | `/api/admin/transactions` | admin. Max 100, names only |
| DELETE | `/api/admin/gigs/:id` | admin. Deletes any gig |
| GET | `/api/admin/audit` | admin. Audit trail, newest first. `page`, `limit` (max 50), `action` |
| POST | `/api/admin/users/:id/unlock` | admin. Clears an account lockout. 400 bad ID, 404 unknown user |
| GET | `/api/health` | public |

Example register body:

```json
{
  "fullName": "Aisha Khan",
  "email": "aisha@example.com",
  "password": "Password123",
  "confirmPassword": "Password123",
  "role": "client"
}
```

Authenticated requests send the token in the standard header:

```
Authorization: Bearer <token>
```

Models: **User**, **Gig**, **Booking** (gig, gigTitle snapshot, client, freelancer, notes, status, createdAt), **Transaction** (booking, gig, client, freelancer, amount taken from the gig price in the database, currency ZAR, status, createdAt), **AuditLog** (action, actor, actorRole, target, IP, details, createdAt). A freelancer's income is the sum of their transactions, so it is always tied to real bookings.

## Testing

### Postman and Newman

The main Postman collection has 9 folders covering the key endpoints, with success and failure cases (missing token, wrong role, foreign gig, malformed ID, injection attempts, extra body fields, rate limit). The collection and environment files are in `/postman`, and the environment holds no real secrets. From the repo root, Newman runs through the npm scripts in the root `package.json`:

```bash
npm run test:api
```

The rate-limit and admin runs have their own scripts (see `package.json`). HTML reports are in `postman/reports`. The admin run prints to the terminal only, so credentials never land in a saved report. The Part 3 security features have their own collection, described under Part 3: Additional security features.

Latest results: the main suite runs 83 requests with 388 of 388 assertions passing, including in the CI Docker job against the containers. **[FILL: totals for the rate-limit and admin runs]**

The rate limiters are in memory, so restart the API before running the rate-limit collection.

### Backend unit tests

From `api`:

```bash
npm test
```

Jest: **52 tests in 3 files, all passing**. `taxService` (30 tests: the SARS bands, the rebates and invalid input), `taxYear` (14 tests: the tax-year boundary, including a leap year) and `authService.lockout` (8 tests). None of them need a database.

### Frontend tests

From `client`:

```bash
npm test
```

Vitest, React Testing Library and user-event: **43 tests in 7 files, all passing** (helpers, ProtectedRoute, gig pages including booking, LoginPage, RegisterPage, IncomePage, and the bookings pages). They check rendering and user interaction, for example that booking sends only the gig ID and notes, that register redirects to login, and that an unexpected server failure does not leak internal file names into the interface.

The Part 2 gap is closed: the Income dashboard and My bookings pages now have their own tests, including one that proves the income page renders the figures the API returned rather than recalculating them.

### Security testing

**OWASP ZAP (dynamic analysis).** Authenticated scans were run with ZAP (Docker and desktop) against the running API using the OpenAPI definition. Result: 0 High, 0 Medium, 0 Low and 5 Informational alerts. Reports and `openapi.json` are in `security/zap`. The Medium/Low rows in the report's Insights table describe the scan environment and are not findings. ZAP found 18 operations in the definition, while the API has more endpoints than that. The two Low findings from the first scan were fixed before the final scans. **[FILL: final ZAP file name, the commit it ran against, and one line for each of the 5 Informational alerts: fixed or accepted, with reason.]**

**npm audit (software composition analysis).** Production dependencies: 0 vulnerabilities in both `api` and `client`. Dev-only findings remain from Newman's dependency tree (reduced from 23 to 14: 5 moderate, 9 high, 0 critical). They are accepted because they are not shipped to production and are only used when running tests.

**Nmap (network discovery).** **[FILL: the command you ran, for example `nmap -A localhost`, a short summary of the open ports, and a link to the screenshot in `docs/evidence/`.]**

**Manual checks:** double-click on Book (button disabled in flight), admin 403 on `/api/transactions/mine` and `/api/income/summary`, admin deleting a booked gig then checking that income, transactions and bookings still return 200, fake and malformed IDs, script injection in gig fields, a client token on freelancer routes, and the account lockout and admin unlock flow.

### Secure code review findings (Part 2)

A review of the source code found five vulnerabilities. Each was fixed and re-tested. Severity scores follow the CVSS bands (Critical 9.0 to 10.0, High 7.0 to 8.9, Medium 4.0 to 6.9, Low 0.1 to 3.9) and are our own estimates for this application.

These map to the OWASP Top 10 (2021) categories A03 Injection (XSS), A01 Broken Access Control, A07 Identification and Authentication Failures (rate limiting), A05 Security Misconfiguration (error leaks) and A02 Cryptographic Failures (HTTP fallback) (OWASP Foundation, 2021).

**Remediation and retesting.** Each fix was followed by a retest, and the Postman/Newman collections, the ZAP scans and the frontend tests were used as regression tests, so that the fixes did not break login, authorisation or the booking flow. Screenshots of each fix and retest are in `docs/evidence/`.


## CI/CD, Static Analysis and Dependency Security (Imraan Moolla, ST10447631)

All screenshots referred to in this section are in `docs/evidence/`.

### CI/CD pipeline

The pipeline is defined in `.github/workflows/ci.yml` and runs on every push to `main`, every pull request and on manual dispatch. It runs with read-only repository permissions, and a newer run on the same ref cancels an older one. It has six jobs, and any failing job fails the whole run.

| Job | What it does |
|---|---|
| backend | `npm ci`, then Jest (52 tests across 3 suites: tax service, tax year, account lockout) |
| frontend | `npm ci`, ESLint, Vitest (43 tests in 7 files), then `vite build` |
| newman | Starts the API against a Mongo 7 service container over HTTPS (self-signed certificate, throwaway admin). Runs the main Postman suite (83 requests, 388 assertions), the admin suite (204), the security suite (lockout and audit logging) and the rate-limit suite at the real limits. Reports are uploaded as artifacts even when a run fails. |
| docker | Builds and starts the full stack with `docker compose up --build --wait`, health-checks the API and client (including the CSP header), then runs the Newman main suite against the running containers. |
| audit | `npm audit --omit=dev` on the API and client. Any production finding fails the build. |
| semgrep | Semgrep rulesets for JavaScript, Node, React and secrets across `api` and `client/src`. Any finding fails the build (`--error`). |

Together these cover unit tests, API integration and security tests, a full-stack container build, dependency scanning, rule-based static analysis and linting.

No secrets are stored in the workflow. The JWT secret, certificates and admin credentials are generated as throwaway values inside each run.

**The pipeline fails when checks fail.** Every job exits non-zero on failure and the run is marked red. Commit `bc32ca4` removed the `users` field from `GET /api/admin/users`. Five admin assertions broke and the run failed, and the fix in `fix/admin-users-response` turned it green again.

Evidence in `docs/evidence/`: `ci-green`, `newman-ci`, `semgrep-ci`, `audit-ci`, `lint-ci`, `docker-running`, `ci-red` and `ci-fixed`.

### Static analysis

Static analysis runs in two places, using two different kinds of tool.

**Semgrep (in `ci.yml`, gates the build).** Rule-based pattern matching. Final result: 0 findings.

**SonarQube Cloud (in `sonar.yml`, runs on every push to `main`).** It performs taint analysis and code-quality checks. It first runs the API and client unit tests with coverage, then uploads the results. The Sonar job does not gate the build, so the Sonar quality gate is reported honestly below rather than hidden.

Evidence in `docs/evidence/`: `sonar-ci`, `sonar-before`, `sonar-after-issues`, `sonar-after-overview`, `sonar-after-gate` and `sonar-accepted-issue`.

#### Findings and how each was fixed

The first scan reported 22 issues, including 10 BLOCKER NoSQL injection findings (`jssecurity:S5147`). After the fixes, the dashboard showed Security, Reliability and Maintainability all rated A, with 0 open issues.

| Finding | Fix |
|---|---|
| NoSQL injection, 10 locations (S5147) | Every user-controlled filter value is now pinned as `{ $eq: String(value) }`. Coercing to a string means an attacker cannot send an object such as `{ "$ne": "" }` that MongoDB would treat as a query operator. Behaviour for normal input is unchanged. My first attempt, a bare `{ $eq: value }`, cleared only 2 of the 10, so the `String()` coercion was needed for the rest. |
| Docker image hygiene (S6505, S6470) | `api/Dockerfile` now uses `npm ci --omit=dev --ignore-scripts` (no install scripts run at build time) and an explicit `COPY` list rather than copying the whole folder. |
| Unhandled promise (S9383) | The server start-up `.catch` now logs the error and exits with code 1. The client `navigate()` call is explicitly marked as intentionally unawaited. |
| Regex denial of service (S8786, 4 places) | Replaced with linear-time code: a loop for the log path, linear email validators with a 254-character cap (API and client), and an `indexOf`-based tag stripper in `sanitize.js`. The stripper deliberately removes the same text as `/<[^>]*>/g`. A "safer" `/<[^<>]*>/` was rejected because input such as `<scr<script>ipt>` would collapse back into `<script>`. |
| Number parsing (S7773) | `parseInt` replaced with `Number.parseInt`. |
| Possible null access (S2259) | Optional chaining in the audit service. Registration now uses a single awaited `User.create(...).catch(...)` where a duplicate returns 409 and any other error is rethrown. |

#### One accepted finding (not fixed)

Sonar still flags `tokenStore.js` in the client (S8475, Browser Storage Poisoning), because the login response flows into `sessionStorage.setItem`. I made one fix attempt: the store now rebuilds the session from checked fields (string token, role allowlist, string-coerced user fields) and validates it on load. That is genuine hardening, but Sonar's trace still reports the finding, so I marked it **Accepted** in Sonar with a comment rather than suppress it in code. My reasoning:

- The token is held in memory. `sessionStorage` is only a refresh fallback and is cleared when the tab closes.
- The JWT expires after 15 minutes.
- The CSP `script-src 'self'` limits the XSS route needed to abuse stored data.
- Moving the token to an httpOnly cookie would remove this finding but would require CSRF protection, which was out of scope for this submission.

#### Coverage and the quality gate

Unit-test coverage is 85.71% of lines in the API files Jest loads and 61.08% of lines in the client. Sonar's overall figure is **38.2%**, because Sonar only counts unit tests. Most of the API is verified by the Newman suites (388 + 204 assertions, plus the rate-limit and security suites), which Sonar does not measure.

The Sonar way quality gate currently **fails**, because Coverage on New Code is below the required 80%. I did not weaken the gate. Raising unit-test coverage of the auth provider (logout, session refresh, register) is the cheapest way to improve it.

### Dependency security

`npm audit --omit=dev` reports 0 vulnerabilities for production dependencies in both the API and client, and it fails the build if that changes. The audit across all dependencies is set to fail only at critical severity, because the known high-severity advisories sit inside Newman's dependency tree. That tree is a test tool that is never shipped in either container.

### Limitations

- No browser-level end-to-end tests (Playwright or Selenium) were added.
- No Trivy container image scan was added.
- The pipeline failure proof relies on the `bc32ca4` regression; I did not run a separate deliberate red-then-green test.
- Overall coverage is 38.2% (unit tests only), the Sonar quality gate fails on new-code coverage, and one Sonar finding is accepted rather than fixed (explained above).
- Sonar is not a blocking job. Semgrep and npm audit are.



## References

OWASP Foundation (2021) *OWASP Top 10:2021*. Available at: https://owasp.org/Top10/ (Accessed: 8 November 2026).

South African Revenue Service (2026) *Rates of tax for individuals*. Available at: https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/ (Accessed: 8 November 2026).
