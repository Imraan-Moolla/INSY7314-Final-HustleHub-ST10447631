# HustleHub+ API

Backend for HustleHub+, built for INSY7314 (Secure Foundations) — Part 1 of the POE.

This part of the project is the API foundation: a secure Express server with JWT-based authentication. There's no database yet — users are kept in an in-memory array for now, which gets replaced with a real database connection in Part 2. Don't be surprised if your registered accounts disappear every time the server restarts; that's expected at this stage, not a bug.

## What's implemented

- User registration and login with bcrypt password hashing
- JWT issued on successful register/login
- A protected route (`GET /api/auth/me`) that requires and validates that JWT — this was flagged partway through as missing against the brief ("JWT must be used to protect API routes beyond login and must be validated on each protected request") and added once we caught it
- Security middleware: Helmet (CSP + security headers), CORS locked to the frontend origin, request body size capped at 10kb
- Optional HTTPS for local dev, with a plain HTTP fallback
- Centralized error handling that logs the real error server-side but never leaks stack traces or internals to the client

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

Passwords need to be 8–72 characters with at least one uppercase letter, one lowercase letter, and one number. New accounts are always created with the `client` role — there's no way to self-register as anything else. Returns `201` with a token and the user object (no password field) on success, `409` if the email's already taken, `400` for anything that fails validation.

### `POST /api/auth/login`

Body:
```json
{
  "email": "jane@example.com",
  "password": "SecurePass123"
}
```

Returns `200` with a fresh token on success. On failure — wrong email or wrong password — you get the same generic `401 Invalid email or password` either way. That's deliberate: it stops someone from using the error message to figure out which emails are actually registered.

### `GET /api/auth/me`

Requires the token from register/login in the `Authorization` header:

```
Authorization: Bearer <token>
```

Returns the current user's profile. `401` if the header's missing or the token is invalid/expired, `404` if the user behind a valid token somehow no longer exists.

## A note on error responses

You'll never get a raw stack trace or internal error detail back from this API, even when something breaks server-side (missing env var, bug, whatever). Every unhandled error gets logged to the server console and the client just sees `"An unexpected error occurred. Please try again later."` If something's misbehaving during testing, check the terminal running the server — that's where the actual error shows up.

## Still to come (Part 2)

- Real database instead of the in-memory user store
- Whatever else the Part 2 brief adds on top of this foundation
