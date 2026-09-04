# HustleHub+ API

Backend for HustleHub+, built for INSY7314 (Information Systems 3D — Application Development Security) — Part 1 of the POE: Secure Foundations.

![HustleHub+ System Architecture](docs/diagram.png)
## Overview

HustleHub+ is a secure freelance exchange market, where freelancers list their services in the form of "gigs" and clients search for and purchase these services. It is also responsible for tracking all financial transactions that occur in the process and providing freelancers with information about their earnings and potential taxes — the latter will be discussed in the POE. Scope of Part 1 is limited to the core of everything — a secure back-end for registering users.

There is currently no database in place; the user list is maintained in an in-memory array until a proper database is implemented in Part 2. Do not be alarmed by the loss of registered users every time the server starts up; this is to be expected for now.

Intended users, once the full system is built out: **Clients** who book freelancers' services, **Freelancers** who list gigs and get paid for them, and an **Admin** role for platform oversight. Part 1 only implements self-registration, and every self-registered account is created as a `client` — role-based access control across all three roles is a Part 2 requirement, not a Part 1 one.

## System architecture

The diagram above shows the full intended MERN shape (React client and MongoDB are Part 2 — dashed in the diagram) and the Express backend exploded into the layers that actually exist right now. The API is split so each layer has exactly one job:

```
server.js                entry point: security middleware, mounts routers, starts HTTP/HTTPS
  └── routes/             maps a URL + method to a middleware chain
        └── middleware/   runs before the controller: rejects bad input or bad tokens early
              └── controllers/  thin HTTP layer — reads req, calls a service, shapes the response
                    └── services/   the actual business logic for each feature
                          └── utils/    stateless helpers (hashing, JWT sign/verify, AppError)
                          └── models/   the only layer that touches the data store
```

Concretely:

- `server.js` wires up Helmet, CORS, and the JSON body parser, then mounts `routes/authRoutes.js` under `/api/auth`. This file is the only place that knows whether we're running HTTP or HTTPS.
- `routes/authRoutes.js` doesn't contain any logic itself — it just declares, for each endpoint, which middleware has to pass before the controller is allowed to run.
- `middleware/validateAuthInput.js` and `middleware/requireAuth.js` are gatekeepers. They either call `next()` to let the request through, or they respond and stop the chain there — the controller never even runs against invalid input or an unverified request.
- `controllers/authController.js` is deliberately thin: `register`, `login`, and `me` each do the same three things — pull data off `req`, call the matching function in `services/authService.js`, translate the result (or a thrown error) into an HTTP response. No business rules live in the controller.
- `services/authService.js` holds the actual decisions — does this email already exist, does this password match, what goes into a newly created user. It takes plain data in and returns plain data out (or throws an `AppError`), with no knowledge of `req`/`res` at all, which is what makes it callable and testable independently of Express.
- `utils/hashpassword.js` and `utils/generateToken.js` are pure, reusable helpers — hashing/comparing passwords and signing/verifying tokens. `utils/AppError.js` is a small `Error` subclass that carries an HTTP status, so a service can throw `new AppError(409, 'message')` and have that status/message flow straight through to the client.
- `models/User.js` is the single point of contact with the data. Every other file asks *this* file for users — nothing else touches the underlying array directly. That's the seam Part 2 will cut along: replacing the array with real database queries only means rewriting this one file.

This split (controller → service → model, instead of putting business logic straight in the controller) is a deliberate architectural choice, not just extra ceremony: it keeps each file testable in isolation, keeps the controller readable as pure request/response plumbing, and means the same pattern scales cleanly to whatever features Part 2 adds — each new feature gets its own controller/service pair following the same shape.

## Request flow

**Register** (`POST /api/auth/register`): the request body is parsed by `express.json()`, then handed to `validateRegisterInput`, which checks the fields exist, are the right type, and that the password meets the complexity rules — if any of that fails, the client gets a `400` and the controller never runs. If validation passes, `register()` calls `authService.registerUser()`, which checks `User.findByEmail()` for a duplicate (throws `AppError(409, ...)` if found), hashes the password with bcrypt, creates the user via `User.createUser()`, and immediately calls `generateToken()` on the new account so the client is logged in right away rather than needing a second call to `/login`.

**Login** (`POST /api/auth/login`): `validateLoginInput` only checks that `email`/`password` were sent as strings — it deliberately does *not* check whether the credentials are correct, because that's a security decision, not a formatting one, and it belongs in the service where it can be checked against the stored hash. `authService.loginUser()` looks the user up, compares the password with bcrypt, and throws the same generic `AppError(401, ...)` regardless of which part was wrong.

**Protected route** (`GET /api/auth/me`): this is the one route that isn't about parsing a body — it's about proving identity. `requireAuth` runs first, checks for a well-formed `Authorization: Bearer <token>` header, and calls `verifyToken()` on it. Only if that succeeds does it attach the decoded payload to `req.user` and call `next()`. The controller then calls `authService.getUserProfile(req.user.id)`, which re-fetches the user fresh from the store rather than trusting the token's contents alone.

**Errors, from any of the above**: a service throws `AppError(status, message)` for an expected failure, or anything else can throw unexpectedly — either way it lands on `next(err)` in the controller, which hands it to `middleware/errorHandler.js`, registered last in `server.js`. If `err.status` is set, that status and message (which we wrote ourselves, so it's safe) go straight to the client. If not, the client always gets a generic `500` and the real error is logged server-side only.

## Token usage

Authentication is stateless: the server never stores a session anywhere. Instead, `generateToken()` (in `utils/generateToken.js`) signs a small payload — just `{ id, role }` — with a secret key (`JWT_SECRET`, kept in `.env` and never committed) and a 1-hour expiry. That signed string is the token.

Deliberately, the payload only carries the minimum needed to identify the user and their permission level. A JWT's payload is base64-encoded, not encrypted — anyone holding the token can decode and read it — so nothing sensitive (like the password hash) is ever put inside one; what makes it trustworthy is the signature, not secrecy of the contents.

On every request to a protected route, the client sends that token back in the `Authorization: Bearer <token>` header. `requireAuth` calls `verifyToken()`, which re-checks the signature against `JWT_SECRET` (catches a forged or tampered token) and checks the expiry (catches a token that's simply too old). Either failure throws, and `requireAuth` turns that into a `401` before the request reaches any actual route logic. The 1-hour expiry is a deliberate trade-off: if a token ever leaks, the window in which it's useful to an attacker is capped, without us needing to maintain any server-side revocation list.

## Validation approach

Input validation lives entirely in middleware, ahead of the controllers and services, rather than being checked inline. That separation keeps the rest of the request pipeline focused on business decisions (does this user exist, does this password match) instead of being cluttered with type-checking and regex, and it means the same validation rules are guaranteed to run consistently no matter what calls the controller later.

Registration validation is intentionally strict: `fullName`, `email`, `password`, and `confirmPassword` must all be present and be strings; the email has to match a basic `@`/`.` pattern; the password must be 8–72 characters and contain at least one uppercase letter, one lowercase letter, and one digit; and `password` must equal `confirmPassword`. The complexity rules exist to push back against weak, easily-guessed passwords being accepted at the door — enforcing this once at signup is far cheaper than trying to fix weak passwords later. Login validation is deliberately lighter — it only confirms `email` and `password` were sent as non-empty strings — because whether the credentials are actually *correct* is a security check that belongs against the stored hash, not something a format check can determine.

## Security rationale

**Passwords are never stored in plain text.** `hashPassword()` runs every password through bcrypt with 10 salt rounds before it touches the user store. Bcrypt is deliberately slow and salts each hash individually, which is what makes stored password hashes resistant to both rainbow-table lookups and brute-force attacks even if the data store were ever exposed.

**Auth failures don't leak information.** Login always returns the same generic `Invalid email or password` message whether the email doesn't exist or the password is simply wrong. If those were distinguished, an attacker could enumerate which emails are registered just by trying logins — the identical message closes that off. (Registration is the one deliberate exception: it does return a specific `409` for a duplicate email, because at that point the user is *proving* they own that address by attempting to claim it, not fishing for whether it exists.)

**Errors never expose internals.** Every route is wrapped in `try`/`catch`, and anything unexpected is passed to `errorHandler.js`. Deliberate, safe failures (thrown as `AppError`) return their real status and message; anything else always returns a generic `500`, with the actual error and stack trace logged server-side only. A client should never be able to fingerprint the server's internals from an error response.

**HTTP headers and origins are locked down.** Helmet sets a Content-Security-Policy restricting where scripts, styles, and connections can load from, disables the `x-powered-by` header so the server stack isn't advertised, and sets a same-site cross-origin resource policy. CORS is restricted to `CLIENT_ORIGIN` specifically, rather than left open to any origin, so only the intended frontend can call this API with credentials.

**Request bodies are capped at 10kb.** This is a small but deliberate guard against a client sending an oversized payload to exhaust server memory or CPU parsing it.

**HTTPS is why any of this is safe to send at all.** Every one of the protections above — hashed passwords, signed tokens, validated input — travels over the wire on every request. Without HTTPS, all of that is sent in plain text and trivially readable to anyone on the same network (a classic man-in-the-middle read). `server.js` can start over HTTPS using a locally configured SSL certificate (`USE_HTTPS=true`, with a cert/key pair), which is how this API is actually run and tested; a plain HTTP fallback exists purely for convenience when a cert isn't set up yet. In any real deployment this must always run behind HTTPS — a JWT or password hash sent over plain HTTP defeats the point of hashing and signing them in the first place.

## Code structure

Naming and layout are kept consistent on purpose: every file in `middleware/`, `controllers/`, `services/`, and `models/` is named after the thing it does (`authController.js` → controller for auth, `authService.js` → service for auth), so the same pattern will read the same way once Part 2 adds more features (e.g. a `gigController.js` / `gigService.js` pair). Nothing outside `models/User.js` touches the in-memory store directly, and nothing outside `services/authService.js` makes an authentication business decision — which is what makes each layer independently readable and testable.

## Getting started

```bash
npm install
```

Create a `.env` file in the project root (don't commit this — it should already be in `.gitignore`):

```
PORT=4000
USE_HTTPS=false
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=replace-this-with-a-long-random-string
JWT_EXPIRES_IN=1h
```

If you want to run over HTTPS locally, set `USE_HTTPS=true` and either drop a self-signed cert/key into `certs/localhost-cert.pem` and `certs/localhost-key.pem`, or point `SSL_CERT_PATH` / `SSL_KEY_PATH` at your own. HTTP is fine for day-to-day dev and is what most of us have been testing against.

Then run it:

```bash
node server.js
```

You should see something like `[server] HustleHub+ API listening on https://localhost:4000` in the terminal. Hit `GET /api/health` to confirm it's alive.

## API endpoints

### `POST /api/auth/register`

Body:
```json
{
  "fullName": "Jane Doe",
  "email": "jane@example.com",
  "password": "SecurePass123",
  "confirmPassword": "SecurePass123"
}
```

New accounts are always created with the `client` role — there's no way to self-register as anything else. Returns `201` with a token and the user object (no password field) on success, `409` if the email's already taken, `400` for anything that fails validation.

### `POST /api/auth/login`

Body:
```json
{
  "email": "jane@example.com",
  "password": "SecurePass123"
}
```

Returns `200` with a fresh token on success, `401` with a generic message on any failure.

### `GET /api/auth/me`

Requires the token from register/login in the `Authorization` header:

```
Authorization: Bearer <token>
```

Returns the current user's profile. `401` if the header's missing or the token is invalid/expired, `404` if the user behind a valid token somehow no longer exists.

## Testing

All three endpoints are covered by a Postman collection in `/postman`, including both the success path and the invalid-input/invalid-credential cases for each (missing fields, weak password, mismatched confirm password, duplicate email, wrong password, unknown email, missing/invalid token). Screenshots of representative requests and responses are in `/docs`. See the demonstration video (linked in the submission) for the API running end-to-end: registration, login with token generation, and an authenticated call to `/me`.

## Still to come (Part 2)

- Real database instead of the in-memory user store — everything above is written so this only touches `models/User.js`
- React frontend, gig creation/browsing/booking, transaction records, role-based access control across Client/Freelancer/Admin
- Rate limiting, expanded security headers, and the rest of the Part 2 brief on top of this foundation
