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

- The `server.js` file configures Helmet, CORS, and the JSON body parser and routes the `routes/authRoutes.js` file at the `/api/auth` route. It’s the only file where the knowledge about the protocol being used is stored, whether it’s HTTP or HTTPS.
- The `routes/authRoutes.js` file is responsible for nothing more than simply specifying for every endpoint what middleware must be passed first in order for the controller to run.
- `middleware/validateAuthInput.js` and `middleware/requireAuth.js` act as guardians and either allow the next piece of the middleware to process the request by calling `next()`, or respond and end the processing of the request by the controller.
- `controllers/authController.js` is purposely lightweight; `register`, `login` and `me` all do the exact same thing — get the data from `req`, call the corresponding function in `services/authService.js`, and convert it (or the error thrown) into an HTTP response. All business logic is outside the controller.
- `services/authService.js` is where real logic is placed — does this email already exists, does this password correspond, what information should be added to the new user. This function accepts plain data and returns plain data (or throws `AppError`) without being aware of `req`/`res`, which is the feature allowing calling this function separately from Express.
- `utils/hashpassword.js` and `utils/generateToken.js` are pure utility functions for password hashing/validation and token generation/verification respectively. `utils/AppError.js` is just a small subclass of Error object with additional field for HTTP status, allowing throwing `new AppError(409, 'message')` in service.
- `models/User.js` is the single point of contact with the data. All other files access *that* file for users – nothing else interacts with the underlying array. And that's the seam Part 2 will exploit: switching from the array to database queries requires nothing but modifying this one file.

This design (controller -> service -> model, rather than having business logic in the controller itself) is an intentional decision: it makes sure that all files remain testable separately, keeps the controller as pure plumbing of request and response, and allows for scalability to any additional functionality that Part 2 may bring, in exactly the same way.
## Request flow


**Register** (`POST /api/auth/register`): The body of the request is parsed with `express.json()`, and passed through the function `validateRegisterInput` that ensures all the required fields are present, have a proper type and the password matches the required complexity. In case something goes wrong during validation, the client receives `400` and nothing else happens. When the validation is completed successfully, `register()` calls `authService.registerUser()`, which uses `User.findByEmail()` to check for a duplicate (and throws `AppError(409, ...)` if it finds one), hashes the password using bcrypt and creates the user by calling `User.createUser()`, and finally calls `generateToken()` on the newly created account in order to automatically log the user in without an additional call to `/login`.

**Login** (`POST /api/auth/login`): The function `validateLoginInput()` only checks if email/password were sent as strings and does not care about anything else. This is because validating credentials is a security feature and should be done inside `authService` in order to validate the password hash. `authService.loginUser()` tries to find the user, check password using bcrypt, and throws the same `AppError(401, ...)` regardless of whether something went wrong with login or with finding the user.

**Protected route** (`GET /api/auth/me`): this is the one route that isn't about parsing a body — it's about proving identity. `requireAuth` runs first, checks for a well-formed `Authorization: Bearer <token>` header, and calls `verifyToken()` on it. Only if that succeeds does it attach the decoded payload to `req.user` and call `next()`. The controller then calls `authService.getUserProfile(req.user.id)`, which re-fetches the user fresh from the store rather than trusting the token's contents alone.

**Errors, from any of the above**: a service throws `AppError(status, message)` for an expected failure, or anything else can throw unexpectedly — either way it lands on `next(err)` in the controller, which hands it to `middleware/errorHandler.js`, registered last in `server.js`. If `err.status` is set, that status and message (which we wrote ourselves, so it's safe) go straight to the client. If not, the client always gets a generic `500` and the real error is logged server-side only.

## Token usage
Authentication is stateless, meaning that the server does not store any session in memory. Rather, `generateToken()` (located in `utils/generateToken.js`) creates a signature for a very basic payload `{ id, role }`, using the secret `JWT_SECRET` (located in the `.env` file, but never committed) with a lifespan of one hour.

On purpose, the payload is very barebones, including only the minimum necessary information about the user and his/her role. The payload of a JWT is base64-encoded and therefore readable for anyone possessing the token. The payload of a JWT is not encrypted for a reason, and no confidential information, like a password hash, should be included in it.

In all requests for a protected endpoint, the user sends back that token via the `Authorization: Bearer <token>` header. `requireAuth()` invokes `verifyToken()` in order to validate that signature again with `JWT_SECRET` (for a forged or compromised token) and the expiration (for an expired token). Either case will throw, and `requireAuth()` will turn that error into a `401` before it even gets to the route handler. This 1 hour of expiration time was intentionally chosen as a trade-off: in case of a leaked token, its usefulness is limited by 1 hour, with no need for any revocation list on our side.
## Validation approach

Input validation sits fully in middleware, before the controllers/services, and not inlined in code anywhere. This ensures that the rest of the request pipeline can remain concerned purely with business logic questions (is this a valid user, do the password match) rather than type checking and regexes, and also ensures that validation rules will always run regardless of whatever calls the controller down the road.

The rules for validating registration are quite strict – `fullName`, `email`, `password`, and `confirmPassword` need to be defined and strings, the email needs to match an `@/.` pattern, the password needs to be between 8 and 72 characters long and include at least one upper case letter, one lower case letter, and one number, and `password` and `confirmPassword` have to match. The password complexity rules are to ensure that weak and guessable passwords are not accepted at all – checking this once during signup is far less costly than fixing password security problems later. Validation for login is much more simple – just ensuring that `email` and `password` were included and are not empty strings – whether they match anything is a security question that needs to be answered by comparing the hash.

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
