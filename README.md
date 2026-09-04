# HustleHub+ API

Backend for HustleHub+, built for INSY7314 (Information Systems 3D — Application Development Security) — Part 1 of the POE: Secure Foundations.

![HustleHub+ System Architecture](docs/diagram.png)
## Overview

HustleHub+ is a secure freelance exchange market, where freelancers list their services in the form of "gigs" and clients search for and purchase these services. It is also responsible for tracking all financial transactions that occur in the process and providing freelancers with information about their earnings and potential taxes — the latter will be discussed in the POE. Scope of Part 1 is limited to the core of everything — a secure back-end for registering users.
There is presently no database set up, but the list of users is stored in an in-memory array until a database is created in Part 2.

You do not have to worry about all your registered users being lost each time you restart the server since this is what is going to keep happening until further notice

Users who will use the software when it is developed fully: **Client** (the user of the services of the freelancer), **Freelancer** (the person providing the gigs and getting paid for it), and **Admin**. The software is auto-registering at Part 1, but it should have role-based access control for all users at Part 2.
## System Architecture

The figure above shows the intended MERN stack architecture (both React client-side and MongoDB are Part 2 components — dashed lines in the figure), as well as Express API exploded into layers actually used in it now. Each API layer performs a single task:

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

• The ‘server.js’ file has settings for Helmet, CORS, and body-parser of JSON data, and routes ‘routes/authRoutes.js’ to the route '/api/auth'. This file is the sole file that knows what protocol is being used, whether HTTP or HTTPS.

- The purpose of the `routes/authRoutes.js` file is solely to provide information on the order of middleware that should be used before each endpoint so that the controller could execute.
- The files `middleware/validateAuthInput.js` and `middleware/requireAuth.js` serve as guards that either pass the request further by calling `next()` or handle the request and terminate it.
- The `controllers/authController.js` file is supposed to be very thin; all three methods, `register`, `login` and `me` do the same — extract data from `req`, call the method in `services/authService.js` and turn it (or an error, if one was thrown) into HTTP response.
  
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

**Plain-text passwords are never saved.** All passwords are hashed by the `hashPassword()` function using bcrypt hashing with 10 rounds of salting before being saved into the user database. Bcrypt is a deliberately slow algorithm that salts each hash uniquely, thus protecting the hashes of passwords from any kind of brute force attack.

**Login auth failures don’t leak info.** The login endpoint responds with the exact same generic `"Invalid email or password"` string regardless of whether the email isn't known to the system or the password is simply incorrect. Distinguishing between the two would allow an attacker to perform a registration enumeration attack on the endpoint simply by repeatedly logging in with different emails, resulting in the same generic error message. (The registration process is the only explicit exception to this rule as it explicitly returns a 409 when the email is already taken.)

**Errors will not leak server internals.** Everything is surrounded by `try` / `catch`, and anything that does not work as expected is sent to `errorHandler.js`. Deliberate and safe errors thrown via `AppError` have a real status and message; anything else will have a `500` response no matter what, but the error itself and the stack trace will be logged on the server side. It should be impossible to fingerprint the internals of the server through error responses.

**HTTP headers and origins are tightly controlled.** Helmet ensures that a Content-Security-Policy prevents the loading of scripts, styles, and connections from specific domains, prevents `x-powered-by` from being set, and enforces a same-site cross-origin resource policy. The CORS is limited to `CLIENT_ORIGIN`, instead of being wide open, ensuring that only the intended frontend can send requests to this API with credentials.

**Request bodies have a maximum size of 10kb.** The reason is simple: it is a protection against the client sending a large payload to drain the server’s memory/CPU.

**It’s HTTPS that makes all of the above possible to transmit securely.** Hashed passwords, signed tokens, validated input – everything that is listed above gets transmitted over the connection with every single request. Without HTTPS, all of this is sent in clear text and is immediately readable by anyone else who might be on the same network segment (a typical man-in-the-middle attack). The `server.js` file can launch the app with HTTPS support by providing an SSL certificate (`USE_HTTPS=true` with a key/cert pair); this API uses this approach for testing and in production, while plain HTTP is just provided as a fallback for cases where there is no SSL certificate configured; in reality, however, this application needs to be behind HTTPS always, as a JWT or hashed password sent in clear text over HTTP is not very useful.

## Code structure

Consistency in naming and organization was intentionally done because every file within `middleware/`, `controllers/`, `services/`, and `models/` is named based on what its functionality is (authController.js -> controller for auth, authService.js -> service for auth), so that when more features are added in part 2, the same format will have the same meaning (like a gigController.js and gigService.js). Nothing outside models/User.js has access to the in-memory database and nothing outside services/authService.js has made an authentication business decision.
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
