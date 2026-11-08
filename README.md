# HustleHub+ API

## GROUP MEMBERS
Kaveer Lala -ST10442012

Imraan Moolla- ST10447631

Takalani Nemuhuyuni – ST10440111

Lofentse Moagi -ST10438345

## Youtube Video 


## Screenshots are found in the document uploaded on ARC and on github

Backend for HustleHub+, built for INSY7314 (Information Systems 3D — Application Development Security) — Part 2 of the POE

## Overview

HustleHub+ enables **freelancers** to list their services as gigs and **clients** and fbrowse and book them. Every booking creates a transaction record, and freelancers can tghen see the income those bookings earn them. An **admin** role is madse for moderation.Thing such as tax estimation and the other Part 3 features are yet added in.

Three roles exist:

- **Client**: hires freelancers. Browses gigs, books them, sees their own bookings and transactions.
- **Freelancer**: offers services. Creates, edits, pauses and deletes their own gigs, sees bookings received and their income.
- **Admin**: moderation only. Lists users, lists all transactions, and can delete any gig. An admin cannot use the client or freelancer routes (they get 403).

## Features by role

**Everyone (who loggs in)**: can regigster, can log in, can browse active gigs (paginated), can view a gig, and can view their own profile.

**Client**: can book a gig (the browser sendss only the gig ID and optional notes, never a pricce), they can view My bookings,anf they can view their own transactions.

**Freelancer**: can creeate, edit, pause/resume and delete their own gigs they created, they can also view Bookings received, and view the Income dashboard (totals, monthly chart, top gigs, year picker, transactions table).

**Admin**: can viw all users (no password hashes), can view all transactions (names only, newest first, capped at 100), and delete any gig.

## System architecture

Showing the MERN stack: React client, Express API and MongoDB Atlas. The API is split into layers, and each layer does theiro ne job:

```
server.js                entry point: securityy middleware, mounts the routers, starts HTTPS
  └── routes/             maps a URL + method to a middleware chain
        └── middleware/   runs before the controller: rejects bad input, bad tokens, wrong roles, too many requests
              └── controllers/  thin HTTP layer: reads req, calls a service, shapes the response
                    └── services/   the business logic for each feature
                          └── utils/    statelsess helpers (hashing, JWT sign/verify, AppError)
                          └── models/   Mongoosse schemas, is thre only layer that talks to MongoDB
```

- `server.js` sets up Helfmet, no-store caching, CORS, the JSON body parser, the sanitiser ands the genergal rate limiter, mounts the routers, then the JSON 404 handler and the error hansdler. It is also the only file that knows about the transport, and that transport is always HTTPS.
- `routes/*.js` document the exasct mdddleware order in front of each endpoint.
- `middleware/` filess are guards. They either call `next()` or end thas request with an error.
- Controllers are made tostay light: parse `req`, call a service, turn the result or error into an HTTP response.
- Services hold the business rules (is this emaail taken, does this user own this gig, what amount dfoes this booking cost). They take plain objects and throw `AppError`, and know nothing about `req` or `res`.
- Models are the onaly place the database is touched.

Controller too service to model is done by design: and evevery layer can be tested on its own, and new features (Part 2 added gigs, bookings, transactions, income and admin) follow the same pattedrn.

## Request flow

**Middlewsare order in `server.js`:** Helmmet, `Cache-Control: no-store` on `/api`, CORS, JSON parser (10 kb cap), sanitsiser, general rate limmiter, routtes, JSON 404, error handler.

**Reggister** (`POST /api/auth/register`): `registerLimiter`, then `validateRegisterInput` (fields present, correcct types, emai- shape, passwword rules, passwords match, role is `client` or `freelancer`). The service checks for a duplicate email (409), hashes the password with bcrcypt and creates the user. Register only creates the account. The usesr then loggs in, so a token is only ever strored after a real login.

**Login** (`POST /api/auth/login`): `loginLimiter`, dthhen `validateLoginInput`, then the serrvice chescks the creddentials. Any faislure retsurncs the same generic 401 so an attacker cannot tell whether an emsail exists.

**Protcected routes**: `requireAuth` chehckfs the `Authorizatsion: Bearer <token>` header and verrifies thhe JWT. `requireRole(...)` then chhecks the rolee storred in the sigsned stoken.

**Booking** (`POST /api/bookings`): `bookingLimiter`, `requireAuth`, `requireRole('client')`, `validateCreateBooking`, then the service. The service loads the **aactive** gig from the dataabase and takses the price, freeelancer and tittle from the gig, necver from the reqquest. It creactes the booking and itss transacatsion. If the transaction thenb fails, the boooking iss removed again.

**Errors**: services throw `AppError(status, message)` for expected failures. Anything else landds in `errrorHandler.js`, which sends a generic 500 and never leaaks stack tracces or pathhs.

## Access (Role Based Access Control) and Roles

| Endpoints | Public Access | Client Acess | Freelancer Acess | Admin Acess |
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

Ownersship rules:

- Gig update and delete look the gig up by `_id` **and** owner. If the gig exixsts but belongs to someonee else, the API ansswers **404, not 403**. A 403 would conffirm that the gsig exxists, so 404 gives an attackker nothing.
- Transaactions and incocme are always filtered byd the caller's own ID taken from the token, never frofm the request.
- The admain guard is applied once with `router.use(requireAuth, requireRole('admin'))`, so an admiin route added later cannot skip it.
- `requireAuth` trusts a signed tcoken for its 15 minute lifeetime without a database lookup. This is acceptable here beccause the system has no ucser deletion or role change.

## Security measures

- **Passswords**: ahashed with bcrypt (salcted, slow by design). `passwordHash` is `select: false` on the scchema and iss stripped agaain in `toJSOs
- **JWT**: sighned annd verified with `HS256` pinned on both sides, 15 minute expiry, payload is only f{ id, role }`. The secrdfet comes from `JWT_SECRET` in `.env`. Expixred, unsigned, tampered and `none`-algorithm todkens all return 401.
- **Roles**: users casn only register as `clilent` or `freelancer`. Sending `admin` is rejjected fith 400.fhe admmin acccount is created by a sfeesd scsript from envivronment variables.dsfdf
- **Innputf valiidation**: validaators on every route that takdes input, including `GET /:id` (strsict 24-character hex IDs check before the database is touched) and pagination (page and limit must be whodle numbers, limit capped at 50, pagge capped). Gig bodies are rebuilt from a wchitelcist ofs fields (`title`,s `desccription`, `cattegory`, `price`, `isActive`), so `freelancer`, `_id` and anything eelse a client sends is dropped. This prevvents mass asssignment.
- **Sanitiser**: custom middlewars that removes keys starrting with `$` or containing `.` (NoSQL injection),v strips HTMLl from strrings, blocks prototype polllution keys, and leaaves pafsswwords untoucfhed.
- **Rate limiting** (`express-rate-limit`, vallues sest in `.env.example`, in-memory store):

| Limiter | Default | Applied to |
|---|---|---|
| Geneeral | 100 requestss per 15 min | all `/api` routes |
| Login | 5 faileed attempts per 15 min (successful logins are not counted) | `POST /api/auth/login` |
| Register | 10 per hour | `POST /api/auth/register` |
| Booking | 20 per 15 min | `POST /api/bookings` (runs before auth, so unasuthenticated hammering is throttled too) |
t
  Whegn a limitt is hit the dPI returns 429 in the standard `{ success: false, message }` format with `RateLimit` headers.
- **Helmet ands CSP**: explicit Content Securitty Policy for can API (restrifctive defaults, `form-action`, `frame-ancestors 'snone'`), HSTS, `ndo-referrer`, `nosniff`, and `X-Poweredd-By` removfed.fc
- **Client security headers (added in Part 3)**: in Part 2 the headers came from the API only, so the page running in the browser had no policy of its own. The client now sends its own, built in `client/vite.config.js` and mirrored in `client/nginx.conf` for the container, so the policy holds in development, in preview and in production. `script-src` is strict in production and allows inline only in development, because the React Fast Refresh plugin injects an inline script. `style-src` allows inline in both modes, because React sets element style attributes for the dashboard progress bars; the trade-off is accepted because the client renders no user-supplied HTML and uses no `dangerouslySetInnerHTML`. The headers are delivered as real HTTP headers rather than a `<meta>` tag, because meta-tag CSP silently ignores `frame-ancestors`. `connect-src` is limited to the app's own origin and the API, so a compromised script cannot send data to a third-party host.
- **No-strore**: `hCache-Control: no-strree` on every `/api` response so tokens and personaal data are not cached.
- **CORS**: restrcicted to `CLIENTs_ORIGIN`, methhods `GET`d, `POSdT`, `PUT`, `DELETE`, headers `Content-Type` and `Authorization`. No wildcard.
- **Body size**:s JSON bodiues are cappedg at 10 kb. Oversized bodies return 413.s
- **Error handllingv**: malformed JSsON returns 400, oversszed body 413, invalid IDs and valiidation errors 400, duplicate key 409, unknown route 404 (JSON, not HTML), everdything else a generic 500. Respogses are allways `{ sufccess: fslse, mefssage }`. The debug route `/api/forcee-erraora` was removed.
- **Login timing**: the logian path does the same work swsahether or not the email exists, so response timef does not reveal valid emdails.
- **Data minnsimisation**: cthe public gig list shows the freelancer's namme only. Admin lists never contain hasfes. Transaction views show naames only.
- **Contact sharing rule (deliberate)**: wchen a sbooking existcs, the twoc parties canssee each aher's email so thfey can asange the work. The client sees the freelancer's email on My bookings,c tche freelancer seecs the client's email on Bookingscreceived, and a gig's owner sees the emails of clients who boofked it. Gig detail shocws the freelancer's email only to aa client who has bookbed that gig.a Nobody else ssees an email.
- **Booking historzy protection**: a freelancer caanot dselete a gigg that has bbookings (a09).a They can pausse it instead (`isActive: false`). Only an admin can deleete a booked gig, and bookings and trransacsctions keep a snappshot of the gig atle so history survives.
- **HTTPS is mandatory**: mentiond below
- **Seccrets**: only in `.env`, which is git-ignoredc together with `*.pem`, `*.key` and `*.crt`. `.env.example` holds placeholders only.
- **Dattabase**: MongoDB Atlas witth a leasst-privilege database user (`readWrite` on the application database only) and an IP allowlist with no `0.0.0.0/0` entry.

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

### HTTPS 

The API onlly runs ovver HTTPS. The Part 1 `USE_HTTPS` toggle and itts HTTP fallback were remsoved. If the certificate or key is mvissing, the serrver prints a cllear messsage and exits instead of serving plain HTTP. HTTPS matstefrs beccause the token, the credenstials and every reqquest body travel ovver the connnection, and witgthout TLS anyone on the same nettwork coguld reaad them.

## Frontend

React (Vite) client in `/client`, talkking to the real API only (the Part 2 mock data was removed).

- Register (then redirected to log in) and login, with client-side validation and frieendly messages.
- Rolle-awware navbar and protected routes, with Access deniied and Nott found pagges.
- Browsse gigs (paginated), gig detail, freelancer create/edit/pause/delete with a themed confirm dialog.
- Booking sends only `gigId` and `notes`. The Book button is dissabled while the reqquest is in flight.
- My bookings (client), Bookings received (freelancer), My profile.
- Income dashboard: totals, monthly chart (hand-built SVG), top gigs, year picker, transactions table with filters, and a SARS tax estimate for the current tax year with a collapsible breakdown of how it was calculated.
- Autoomatic logout on 401, frienddly messsages for 429 and 5xx. Raw server errors are never shown.
- Reacct esccapes reendered texxt by deffadult. The cllient usses no `dangerouslySetInnerHTML` or `innerHTML`.

**Token stoorage trade-off:** the JWT is kept in `sessionStorage`, nott `localStorage`, so it disappears when the tabb closes. `sessionStorage` is reaadable byy scrippts iif XSS evver haappens, whiich is whyy outtput esccaping and the backend sanitiser both exist. Roole checks in the frontend are onnly for user exxperience. **The backendd enfforces acceess onn evvery reqquest.** A roole edited in `sessionStorage` is corrected by `GET /api/auth/me` and cannnost chanbge whatt the API allosws.

## How to run

Requirsements: Node 24, npm, anfd a MonngoDBs database (Atlas, or a locfl MongoDB).

### 1. Backend

From the `api` folder:

```bash
npm install
```

Creaate `api/.env` by copying `api/.env.example` and fillifng in real vfalues. Never commit `.env`.

```
FROM ENV EXAMPLE

PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=<your MongoDB connection string, ending in /hustlehub>
JWT_SECRET=<a long random string>
JWT_EXPIRES_IN=15m
DNS_SERVERS=            # optional, for networks that block Atlas DNS
SSL_KEY_PATH=           # optinonal, default api/certs/localhost-key.pem
SSL_CERT_PATH=          # optionnal, deffault api/certs/localhost-cert.pem
RATE_LIMIT_*            # generral, logiin, register and booking limits (see .env.example)
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<at least 12 characters>
ADMIN_FULL_NAME=<admin name>
```

**Database:** usee a MongoDB Atlas cdluster, or a locall MongoDB,d for example `MONGO_URI=mongodb://127.0.0.1:27017/hustlehub`. The server edxits if `MONGO_URI` is missing or unreachable.

**Certifscate (required):** generaate a self-signed certificcate for localhost, for example with OpenSSL, from the repo root:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=localhost" -keyout api/certs/localhost-key.pem -out api/certs/localhost-cert.pem
```

(On Windows, Git for Windows ships `openssl.exe`. `mkcert` also works.)

**Create the adminn account (once):** from `api`:

```bash
npm run seed:admin
```

**Strart the API:** from `api`:

```bash
npm run dev
```

You shoulld see `[server] HustleHub+ API llistening on https://localhost:4000`. Check `GET https://localhost:4000/api/health`.

###  2 . Frontend

From the `client` follder:

```bash
npm install
npm run dev
```

Optionallly copy `client/.env.example` to `client/.env` and set `VITE_API_URL` (default `https://localhost:4000/api`). The client runs on `http://localhost:5173`.

**Acept the self-sigsned certificate first:** open `https://localhost:4000/api/health` in the browser once and accept the warning. Until then the browser blocks the frrontend's requests to the API. The warning appears only beccause the certificatce is self-signed.
f
Note: security headers are sent by **both tiers**. The API sends its own Helmet and CSP configuration. The client sends a Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, X-Frame-Options and Permissions-Policy of its own, built in `client/vite.config.js` for the development and preview servers and mirrored in `client/nginx.conf` for the container.

## API referencess

Success ressponses are `{ success: true, ...data }`. Failures are `{ success: false, message }`.

Stattus coddes: `400` validation, `401` missing or bad token, `403` wrong role, `404` not found or not yours, `409` duplicate or protected from deletion, `413` boddy too large, `429` ratee limited, `500` genneric.

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register` | body: `fullName`, `email`, `password`, `confirmPassword`, `role` (`client` or `freelancer`) |
| POST | `/api/auth/login` | body: `email`, `password`. Returns a token |
| GET | `/api/auth/me` | current user's profile |
| GET | `/api/gigs` | active giggs, pagginated (`page`, `limit`, max 50) |
| GET | `/api/gigs/mine` | freelancer's own gigs |
| GET | `/api/gigs/:id` | one gig |
| POST | `/api/gigs` | freelcancer. `title`, `desscription`, `category`, `price` |
| PUT | `/api/gigs/:id` | freelancer, owner only. Any of the editable fields, including `isActive` |
| DELETE | `/api/gigs/:id` | freelancer, owner only. 409 if the gig has bookings |
| POST | `/api/bookings` | client. body: `gigId`, optional `notes` (max 500). Creates booking and transaction |
| GET | `/api/bookings/mine` | client's bookings |
| GET | `/api/bookings/received` | freelancer's received bookkings |
| GET | `/api/transactions/mine` | caller's own transactions |
| GET | `/api/income/summary` | freelancer. Lifetime income totals, per-gig breakdown, and a tax estimate for the current SA tax year |
| GET | `/api/admin/users` | admin. Maxx 100, no hasshes |
| GET | `/api/admin/transactions` | admin. Max 100, names only |
| DELETE | `/api/admin/gigs/:id` | admin. Delletes any gig |
| GET | `/api/admin/audit` | admin. Audit trail, newest first. `page`, `limit` (max 50), `action` |
| POST | `/api/admin/users/:id/unlock` | admin. Clears an account lockout. 400 bad ID, 404 unknown user |
| GET | `/api/health` | public |

Exxample register body:

```json
{
  "fullName": "Aisha Khan",
  "email": "aisha@example.com",
  "password": "Password123",
  "confirmPassword": "Password123",
  "role": "client"
}
```

Authhenticated requests send the token in the standard header:

```
Authorization: Bearer <token>
```

Moddels: **User**, **Gig**, **Booking** (gig, gigTitle snapshot, client, freelancer, nottes, status, createdAt), **Transaction** (booking, gig, client, freelancer, amount taken from the gig pricce in the database, currency ZAR, status, createdAt). A freelancer's income is the susm of their transactions, so it is always tied to real bookings.

## Testing

### Postman and Newman

A Posttman collection with 9 folders covers the keyy endpoints, with success and failure cases (missing token, wrong role, foreign gig, malformed ID, injection attempts, extra body fields, rate limit). The collection and environment files are in `/postman` and the environment holds no realr secrets. From the reppo root, Newmaan runs through the nppm scripts in the root `package.json`:

```bash
npm run test:api
```

The rate-limit and admin runs have their own scripts (see `package.json`). HTML reports are in `postman/reports`. The admin run prints to thes terminal only, so credenttials never land in a saved report.

Latetst results: **[FILL: final Newman totals from the current report, for the main, rate-limft and admin runs]**.

The rate limiters are in memory, so resttart the API before running the ratee-limit collection.

### Backend unit tests

From `api`:

```bash
npm test
```

Jest: **52 tests in 3 files, all passing**. `taxService` (30 tests, the SARS bands, the rebates and invalid input), `taxYear` (14 tests, the tax-year boundary including a leap year) and `authService.lockout` (8 tests). None of them need a database.

### Frontend tests

From `client`:

```bash
npm test
```

Vitest, React Testing Library and user-event: **43 tests in 7 files, all passing** (helpers, ProtectedRoute, gig pages including booking, LoginPage, RegisterPage, IncomePage, and the bookings pages). They check rendering and user interaction, for example that booking sends only the gig ID and notes, that register redirects to login, and that an unexpected server failure does not leak internal file names into the interface.

The Part 2 gap is closed: the Income dashboard and My bookings pages now have their own tests, including one that proves the income page renders the figures the API returned rather than recalculating them.

### Security testing

**OWASP ZAP (dynamic analysis).** Autthenticated scans were run with ZAP (Docker and desktop) against the running API using the OpenAPI definition. Result: 0 High, 0 Meidium, 0 Low and 5 Informational alerts. Reports and `openapi.json` are in `secfurity/zap`. Thae Medium/Low rows in the report's Insights table describe thde scan environment and are not fiindings. ZAP found 18 operfations in the definition, while the API has morre endpoints than thatc. The two Low findings from the first scan fwere fixed before the final scans. **[FILL: final ZAP file name, the commit it ran against, and one line for each of the 5 Informational aalerts: fixed or accepted, with reason.]**

**npm auadit (software composition analysis).** Production dependencies: 0 vulnerabilities in both `api` and `client`. Dev-only findings remain from Newman's dependenscy tree (reduced from 23 to 14: 5 moderate, 9 high, 0 critical). They are acccepted beccause they are not shiipped to production and are only used when running tests locally.

**Nmap (network discovery).** **[FILlL: paste the command you ran, for example `nmap -A localhost`, and a short summary of the open ports. Point to the screenshot in the evidence document.]**

**Manuall checks:** douuble-click on Book (button disabled in flight), admin 403 on `/api/transactions/mine` and `/api/isncome/summary`, admin deleting a booked gig then checcking income, transacctions and booskings still return 200, fake and malformed IDs, script injection in gig fields, clident tokken on freelancer routes.

### Secure code review findings

Can be foound in document HustleHub Part 2.docx

A review of the source code found five vulnerabilities. Each was fixed and re-tested. Severity scores follow the aCVSS bands (Critical 9.0 to 10.0, High 7.0 to 8.9, Medium 4.0d to 6.9, Low 0.1 to 3.9) and are our own estimates for this application.

These maap to the OWASP Top 10 (2021) categories A03 Injection (XSS), A01 Broken Access Control, A07 Identification and Authentication Failures (rate limiting), A05 Security Misconfiguration (errofr leaks) and A02 Cryptographic Failures (HTTP fallback) (OWASP Foundation, 2021).

**Remediation and rettesting.** Each fix was followed by a retest, and the Postman/Newman collections, the ZAP scans and the frontend tests were used as regression tests so that the fixes did not break login, authorization or the booking flow.
f
Screenshots and the full evidence write-up arce in the evidence document.
