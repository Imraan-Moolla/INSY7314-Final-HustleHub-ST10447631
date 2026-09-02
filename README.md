# HustleHub+ API

Backend for HustleHub+, built for INSY7314 (Secure Foundations) — Part 1 of the POE.

This part of the project is the API foundation: a secure Express server with JWT-based authentication. There's no database yet — users are kept in an in-memory array for now, which gets replaced with a real database connection in Part 2. Don't be surprised if your registered accounts disappear every time the server restarts; that's expected at this stage, not a bug.

## System architecture

The API is split into layers, and each one has exactly one job. That's a deliberate choice, not just tidiness — it means the storage layer (the only thing that will change in Part 2, when the in-memory array becomes a real database) can be swapped out without touching validation, auth, or business logic at all.

```
server.js               entry point: security middleware, mounts routers, starts HTTP/HTTPS
  └── routes/            maps a URL + method to a middleware chain
        └── middleware/  runs before the controller: rejects bad input or bad tokens early
              └── controllers/   the actual business logic for each endpoint
                    └── utils/       stateless helper logic (hashing, JWT sign/verify)
                    └── models/      the only layer that touches the data store
```

Concretely:

- `server.js` wires up Helmet, CORS, and the JSON body parser, then mounts `routes/authRoutes.js` under `/api/auth`. This file is the only place that knows whether we're running HTTP or HTTPS.
- `routes/authRoutes.js` doesn't contain any logic itself — it just declares, for each endpoint, which middleware has to pass before the controller is allowed to run.
- `middleware/validateAuthInput.js` and `middleware/requireAuth.js` are gatekeepers. They either call `next()` to let the request through, or they respond and stop the chain there — the controller never even runs against invalid input or an unverified request.
- `controllers/authController.js` holds `register`, `login`, and `me`. This is where the actual decisions happen (does this email already exist, does this password match), but by the time code reaches here, the request shape and (for `me`) the caller's identity have already been guaranteed by the middleware above it.
- `utils/hashpassword.js` and `utils/generateToken.js` are pure, reusable helpers — hashing/comparing passwords and signing/verifying tokens. They don't know anything about Express or HTTP; they'd work identically if this were a CLI tool.
- `models/User.js` is the single point of contact with the data. Every other file asks *this* file for users — nothing else touches the underlying array directly. That's the seam Part 2 will cut along: replacing the array with real database queries only means rewriting this one file.

## Request flow

**Register** (`POST /api/auth/register`): the request body is parsed by `express.json()`, then handed to `validateRegisterInput`, which checks the fields exist, are the right type, and that the password meets the complexity rules — if any of that fails, the client gets a `400` and `register()` never runs. If validation passes, `register()` checks `User.findByEmail()` for a duplicate (`409` if found), hashes the password with bcrypt, creates the user via `User.createUser()`, and immediately calls `generateToken()` on the new account so the client is logged in right away rather than needing a second call to `/login`.

**Login** (`POST /api/auth/login`): `validateLoginInput` only checks that `email`/`password` were sent as strings — it deliberately does *not* check whether the credentials are correct, because that's a security decision, not a formatting one, and it belongs in the controller where it can be checked against the stored hash. `login()` looks the user up, compares the password with bcrypt, and returns the same generic `401` regardless of which part was wrong.

**Protected route** (`GET /api/auth/me`): this is the one route that isn't about parsing a body — it's about proving identity. `requireAuth` runs first, checks for a well-formed `Authorization: Bearer <token>` header, and calls `verifyToken()` on it. Only if that succeeds does it attach the decoded payload to `req.user` and call `next()` — `me()` then trusts `req.user.id` without re-checking anything, because `requireAuth` already did that work.

## Token usage

Authentication is stateless: the server never stores a session anywhere. Instead, `generateToken()` (in `utils/generateToken.js`) signs a small payload — just `{ id, role }` — with a secret key (`JWT_SECRET`, kept in `.env` and never committed) and a 1-hour expiry. That signed string is the token.

Deliberately, the payload only carries the minimum needed to identify the user and their permission level. A JWT's payload is base64-encoded, not encrypted — anyone holding the token can decode and read it — so nothing sensitive (like the password hash) is ever put inside one; what makes it trustworthy is the signature, not secrecy of the contents.

On every request to a protected route, the client sends that token back in the `Authorization: Bearer <token>` header. `requireAuth` calls `verifyToken()`, which re-checks the signature against `JWT_SECRET` (catches a forged or tampered token) and checks the expiry (catches a token that's simply too old). Either failure throws, and `requireAuth` turns that into a `401` before the request reaches any actual route logic. The 1-hour expiry is a deliberate trade-off: if a token ever leaks, the window in which it's useful to an attacker is capped, without us needing to maintain any server-side revocation list.

## Validation approach

Input validation lives entirely in middleware, ahead of the controllers, rather than being checked inline inside `register`/`login`. That separation keeps the controllers focused on business decisions (does this user exist, does this password match) instead of being cluttered with type-checking and regex, and it means the same validation rules are guaranteed to run consistently no matter what calls the controller later.

Registration validation is intentionally strict: `fullName`, `email`, `password`, and `confirmPassword` must all be present and be strings; the email has to match a basic `@`/`.` pattern; the password must be 8–72 characters and contain at least one uppercase letter, one lowercase letter, and one digit; and `password` must equal `confirmPassword`. The complexity rules exist to push back against weak, easily-guessed passwords being accepted at the door — enforcing this once at signup is far cheaper than trying to fix weak passwords later. Login validation is deliberately lighter — it only confirms `email` and `password` were sent as non-empty strings — because whether the credentials are actually *correct* is a security check that belongs in the controller against the stored hash, not something a format check can determine.

## Security rationale

**Passwords are never stored in plain text.** `hashPassword()` runs every password through bcrypt with 10 salt rounds before it touches the user store. Bcrypt is deliberately slow and salts each hash individually, which is what makes stored password hashes resistant to both rainbow-table lookups and brute-force attacks even if the data store were ever exposed.

**Auth failures don't leak information.** Login always returns the same generic `Invalid email or password` message whether the email doesn't exist or the password is simply wrong. If those were distinguished, an attacker could enumerate which emails are registered just by trying logins — the identical message closes that off. (Registration is the one deliberate exception: it does return a specific `409` for a duplicate email, because at that point the user is *proving* they own that address by attempting to claim it, not fishing for whether it exists.)

**Errors never expose internals.** Every route is wrapped in `try`/`catch`, and anything unexpected is passed to `errorHandler.js`, which logs the real error (with stack trace) server-side only, and always returns the same generic `"An unexpected error occurred"` message to the client — regardless of whether the real cause was a bug, a misconfigured environment variable, or something else. A client should never be able to fingerprint the server's internals from an error response.

**HTTP headers and origins are locked down.** Helmet sets a Content-Security-Policy restricting where scripts, styles, and connections can load from, disables the `x-powered-by` header so the server stack isn't advertised, and sets a same-site cross-origin resource policy. CORS is restricted to `CLIENT_ORIGIN` specifically, rather than left open to any origin, so only the intended frontend can call this API with credentials.

**Request bodies are capped at 10kb.** This is a small but deliberate guard against a client sending an oversized payload to exhaust server memory or CPU parsing it.

**Transport encryption is configurable per environment.** `server.js` can start either over HTTPS (with a real cert/key pair) or plain HTTP for local dev convenience — in a deployed environment this should always run behind HTTPS so tokens and credentials are never sent in the clear.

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

You should see something like `[server] HustleHub+ API listening on http://localhost:4000` in the terminal. Hit `GET /api/health` to confirm it's alive.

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

## Still to come (Part 2)

- Real database instead of the in-memory user store — everything above is written so this only touches `models/User.js`
- Whatever else the Part 2 brief adds on top of this foundation
