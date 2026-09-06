# HustleHub+ API

Backend for HustleHub+, built for INSY7314 (Information Systems 3D — Application Development Security) — Part 1 of the POE: Secure Foundations.

![HustleHub+ System Architecture](docs/diagram.png)
## Overview

HustleHub+ is a secure freelance exchange market, where freelancers can list their services in the form of gigs and clients search for and purchase these services. It is also responsible for tracking all financial transactions that occur in the process and providing freelancers with information about their earnings and potential taxes — however this will be discussed in later part of the POE. Scope of Part 1 is limited to the core of everything — a secure back-end for registering users.
There is presently no database set up, but the list of users is stored in an in-memory array until a database is created in Part 2.

You do not have to worry about all your registered users being lost each timv you restart the server since this is what is going to keep happening until further notice

When the software is developed the people who will use the system,: **Client** (the person who hires/uses services of the freelancer), **Freelancer** (the person provviding the gigs and getting paid for it), and **Admin**. The software is auto-registering for now at Part 1, but it should have role-based access control for all users at Part 2.
## System Architecture

The figure above shows the intended MERN stack architecture (both React client-side and MongoDB are Part 2 components — dashed lines in the figure), as well as Express API exploded into layers actually used in it nowv. Each API layer performs a single task:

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

• The ‘server.js’ file has settings for Helmet, CORS, and body-parser of JSON data, and routes ‘routes/authRoutes.js’ to the route '/api/auth'. This file is the only file that knows what protocol is being used, whether HTTP or HTTPS.

- The only reason whyu  `routes/authRoutes.js` file exsists is the documentation of the order of the middleware that must be used before each endpoint for the controller to run.
  
- The ` middleware/validateAuthInput.js` and thgn `middleware/requireAuth.js` files work as ensuers/guards, which will then either allow the request to continue the execution by calling `next()`, or handle the request and end it.
- Its important that the  `controllers/authController.js` file must be light: with all 3 functions, `register`, `login` and `me` doing exactly the same thing: parse the data from `req`, invoke the function in `services/authService.js` and transform it (or if there is an error) into an HTTP response.
  
- `services/authService.js` is where all the business logcic goes - whether this email is already takenor  whether this password matches, what should be added to the new user etc. It takes regular objects and gives regular objects (or throws `AppError`) without knowing about `req`/`res`, which makes it possible to call this function independently of Express.
- `utils/hashpassword.js` and `utils/generateToken.js` are simple utility functions responsible for hashing/password validation and generating/verifying tokens respectively. `utils/AppError.js` is just a tiny subclass of the Error object with one extra field , a HTTP status code - so that it becomes possible to throw `new AppError(409, 'message')` in service.
- `models/User.js` is the only plade where the data is acctually accessed. Any othevr files refer to *this* file in order to get the users - no one else uses this array. And that is going to be the same used in Part 2 - the transition from the array to databased queries needs no more than changing this file.

Such arrangement (controller → service → model, instead of business logic being part of the controller) is done by design because it ensures that all files can be tested individually, makes the controller completely responasible for only passing requests and responses, and allows scaling up to include whatever other functionality Part 2 may bring.
## Request flow

**Register** - (` POST /api/auth/register`): The body of the recquest is decryppted using `express.json()` and then passed to `validateRegisterInput` function which then verifies that all required fields are present,and have proper type and the password then meets the requirements. If there is any problem during the process, the client receives a `400` status code and then the process is then stopped. Once the input was fully validated successfully, `register()` then runs the `authService.registerUser()`. The other uses `User.findByEmail()` in order to check for anmy duplicates (if it finds any, it throws `AppError(409`) and then itd hashes password with bcrypt and creates new user via `User.createUser()`. Finally, the new user is being run through `generateToken()` function, and thus making it auto-login.

**Login** - ( `POST /api/auth/login`): The `validateLoginInput()` function makes sure that email/password was provided and are strings and doesn't care about anything else. The reason for it is that the credentials are meant to be ensured and verified for security reasons and therefore need to be checked inside `authService` where the passsword hash can be checked. `authService.loginUser()` tries to find user and verify password with bcrypt and throws the same `AppError(401, ...)` if there is any error either during the search or during password check.

**Protected route** - (`GET  /api/auth/me`): in this route its not about parsing a body but it's about proving and ensuring the identity of user. `requireAuth` runs first, checks fri a formed `Authorization: Bearer <token>` header, and calls `verifyToken()` on ift. Onlyy if that then succeeds does it attach the decoded payload to ad `req.user` and call `next()`. The controller then calls `authService.getUserProfile(req.user.id)`, which then fetches the user fresh from the store again rather than trusting the token's contents alone.

**Errors, from any of the above**: a service throws `AppError(status, message)` for ana expected failure, or anything else can throw unexpectedly — either way it lands on `next(err)` in gthe controller, which hands it to `middleware/errorHandler.js`, registered last in `server.js`. If `err.status` is then a set, that status and message (which we  wrote ourselves, so it's safe and secure) go straight to the client. If not, the client always gets a cgeneric `500` and the real error is logged server-side only.

## Token usage
Authentication is full ystateless, meaning that the server does not store any session in memory. Rather, `generateToken()` (located in `utils /generateToken.js`) creates a signature for a very basic payload `{ id, role }`, using the secret `JWT_SECRET` (located inf the `.env` file, but never committed) with a full lifespan of one hour.

It is on purpose that the the payload is very barebones, uincluding only the minimum necessary information about the user and his/her role. The payload of a JWT is b base64-encoded and is therefore  readable for anyone possessing the token. The payload of a JWT has  not encrypted for a reason, and no confidential information, like a password hash, should be included in it.

In all reqquests for a protected endpoint, the user sends back that token via the `Authorisation: Bearer <token>` header. `requireAuth()` invokes `verifyToken()` inn order to validate that signature again with `JWT_SECRET` (for a forged token) and the expiration (for an expired token). Eiither case would throw, and `requireAuth()` will turn that error into a `401` before it even gets to the route handler. This 1 hour of expiration time was  chosen as a trade-off: in case a token got leaked, so its only in a 1 hour period which can be used, with no need for any revocation list on our side.
## Validation approach

Input validation sits fully in middleware, before the controllers/services, and not inlined in code anywhere. This ensures that the rest of the request pipeline can remain concerned purely with business logic questions (is this a valid user, do the passsword match) rather than type checking and regexes, and also ensures that validation rules will always run regardless of whatever calls the controller down the road.

The rules for validating registration are quite strict – `fullName`, `email`, `password`, and `confirmPassword` need to be defined and strings, the email needs to match an `@/.` patttern, the password needs to be between 8 and 72 characters long and include at least one upper case letter, one lower case letter, and one number, and `password` and `confirmPassword` have to match. The password complexity rules are to ensure that weak and guessable passwords are not accepted at all – checking this once during signup is far less costly than fixing password security problems later. Validation for login is much more simple – just ensuring that `email` and `password` were included and are not empty strings –\ whether they match anything is a security question that needs to be answered by comparing the hash.

## Security rationale

**Plain-text passwords are not and never are saved.** All passwords are hashed by the `hashPassword()` function using a bcrypt hashing with ten rounds of salting before being saved into the user database. Bcrypt is a  slow on purpose algorithm that salts each hash uniquely, thus protecting the hashes of passwords from any kind of brute force attack.

**Failure of login will never revael information.** Login endpoint provides a same generic response of `"Invalid email or password"` irrespective of the condition whether the email is unknown to the system or if the password is wrong. The reason why we cannot differentiate between the two conditions is that differentiating the two will give attackers enough ability to perform registration enumeration on the endpoint by logging in with different emails all the time. (Registration is the sole exception to this rule since it gives back a 409 if the email is already registered.)

**Errors will never reveal any server internals.** Everything is wrapped with `try`/`catch`, and,  anything that does not do what its is supposed to do is handed to `errorHandler.js`. Intentional and safe errors created using `AppError` have their own status code and message; everything else will receivve a `500` response regardless of the situation, but the actual error and its stack trace will be logged on the server-side. It should be impossible to determine any internal details of the server through errors.

**HTTP headers and origins are tightly restricted.** Helmet makes sure that the Content-Security-Policy prevents loading of scripts, styles, and connections from certain domains, disallows `x-powered-by` to be set, and implements same-site cross-origin resource policy. The CORS is limited to `CLIENT_ORIGIN`, not wide open, thus making sure that only the intended frontend will be able to make API requests.

**Request body can’t exceed 10 kb in size.** There is no rocket science behind this – it is an anti-measure to prevent the client from flooding server’s CPU/memory with large payload.

**And all of this becomes possible through HTTPS.** Hashed password, signed token, valid input – all this, mentioned above, is sent through the connection with each request. But in case of lack of HTTPS security, all this data would be sent unencrypted, and any person connected to the same network segment could read it (that's called man-in-the-middle attack). The `server.js` file is capable of starting the application with HTTPS enabled by using SSL certificate (`USE_HTTPS=true`, key/cert pair). This particular API is using this technique for development and production purposes. And jsut plain HTTP is just a fallback option in case when there is no SSL certificate at all. But its important that this application must be always running under HTTPS.

## Code structure

There is consistency in ther naming and structure since each file in middleware, controllers, services, and models folders is named according to the functionality of it (authController.js – auth controller, authService.js – auth service). So that in the case of adding new functionality in part 2, the same pattern would hold true and be seamless (e.g., gigController.js and gigService.js). Nothing outside the models/User.js folder can access the in-memory database and nothing outside services/authService.js has made an authentication business decision.
## How to run

```bash
npm install
```

Create a `.env` file in the project root (do not commit this howevr — it should already be in `.gitignore`):

```
PORT=4000
USE_HTTPS=false
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=replace-this-with-a-long-random-string
JWT_EXPIRES_IN=1h
```

If you wish to run iut over HTTPS locally, set `USE_HTTPS=true` and either drop a self-signed cert/key into `certs/localhost-cert.pem` and `certs/localhost-key.pem`, or point `SSL_CERT_PATH` / `SSL_KEY_PATH` at your own. HTTP is fine for day-to-day dev and is what most of us have been testing against in devvelopment.

Then run it:

```bash
node server.js
```

You should see something like `[server] HustleHub+ API listening on https://localhost:4000` which shows your on the right track, in the terminal. Hit `GET /api/health` to confirm it's alive.

## API endpoints

### `POST  /api/auth/register`

Body:
```json
{
  "fullName": "Imraan Moolla",
  "email": "st10447631@gmail.com",
  "password": "AVerySecurePassword123$",
  "confirmPassword": "AVerySecurePassword123$"
}
```

New accocunts are always created with the `client` role — there's no way to self-register as anything else. Returnss a `201` with a token and the user object (no password field) on success, `409` if the email's already taken, `400` for anything that fails validation.

### `POST  /api/auth/login `

Body:
```json
{
  "email": "st10447631@gmail.com",
  "password": "AVerySecurePassword123$"
}
```

Returns `200` with a fresh token on a success , `401` with a generic message on any failure.

### `GET  /api/auth/me ` 

Requires the token from register/login in the `Authorization` header:

```
Authorisation: Bearer <token>
```

Returns al the current users profile. `401` if the header's missing or the token is invalid/expired, `404` if the user behind a valid token somehow no longer exists.

## Testing

All three endpoints are covered by a Postman collection in `/postman`, including both the success path and the invalid-input/invalid-credential cases for each (missing fields, weak password, mismatched confirm password, duplicate email, wrong password, unknown email, missing/invalid token). Screenshots of representativve requests and responses are in `/docs`. See the demonstration video (linked in the submission) for the API running end-to-end: registration, login with token generation, and an authenticated call to `/me`.

## Whats to be done for (Part 2)

- Real database instead of the in-memory user store — everything above is written so this only touches `models/User.js`
- React frontend, gig creation/browsing/booking, transaction records, role-based access control across Client/Freelancer/Admin
- Rate limiting, expanded security headers, and the rest of the Part 2 brief on top of this foundation
