# Authentication (Full Flow) — LMS (MERN)

This document explains **how authentication works end-to-end** in this repo (backend + frontend): routes, controllers, tokens, cookies, refresh flow, password reset, and frontend state handling.

**Repo root:** `S:/imp/LMS-NEW - Copy - Copy`  
**Backend:** `backend/` (Node.js, Express, MongoDB/Mongoose)  
**Frontend:** `frontend/` (React, Vite, Redux Toolkit, Axios)

---

## 1) High-level architecture

- **Primary auth mechanism:** **JWT access token** (short-lived), sent by frontend in `Authorization: Bearer <accessToken>`.
- **Session persistence / refresh:** **HTTP-only refresh token** stored in a **cookie** (`refreshToken`). Browser sends it automatically on refresh requests because Axios uses `withCredentials: true`.
- **User session invalidation (global):** `User.tokenVersion` is incremented to invalidate old access/refresh tokens after “logout all devices” or after password reset.
- **Roles:** `ADMIN`, `STUDENT` (see `User.model.js`). Public registration only allows **STUDENT**.

---

## 2) Tech stack (relevant files)

### Backend
- Express app: `backend/src/app.js`
- Server entry: `backend/src/server.js` (loads `.env` via `dotenv/config`, connects DB, listens)
- Routes: `backend/src/routes/auth.routes.js`
- Controller: `backend/src/controllers/authController.js`
- Auth middleware: `backend/src/middlewares/auth.middleware.js`
- User model: `backend/src/models/User.model.js`
- Token helpers: `backend/src/utils/generateTokens.js`
- Email (reset link): `backend/src/utils/sendEmail.js`

### Frontend
- Axios instance + interceptors: `frontend/src/services/axios.js`
- Redux slice: `frontend/src/features/auth/authSlice.js`
- Redux thunks: `frontend/src/features/auth/authThunks.js`
- API wrappers: `frontend/src/features/auth/authApi.js`
- App bootstrap (refresh on load): `frontend/src/App.jsx` calls `refreshUser()` on mount

---

## 3) Backend: base URL and mounting

In `backend/src/app.js`:
- `app.use(express.json())`
- `app.use(cookieParser())`
- CORS allows origins such as `http://localhost:5173`, `http://localhost:5174`, `https://learnspace-kappa.vercel.app`, plus `process.env.CLIENT_URL` if set (and origin must be in allowlist).
- `credentials: true` is enabled (required for cookies).

Auth routes are mounted at:
- **`/api/auth`** → `authRoutes`

So full paths are:
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout` (protected)
- `POST /api/auth/logout-all` (protected)
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password/:token`

---

## 4) Backend: data model (`User`)

File: `backend/src/models/User.model.js` (Mongoose)

Key fields:
- `name` (required, trimmed, 2–100 chars)
- `email` (required, unique, lowercase, trimmed, regex validated)
- `password` (required, min 6 chars; stored as **bcrypt hash**)
- `role`: enum `["ADMIN","STUDENT"]`, default `STUDENT`, required
- `isActive` (Boolean, default `true`)
- `tokenVersion` (Number, default `0`) — used to invalidate issued tokens
- `resetPasswordToken` (String, optional) — **SHA-256 hash** of the token emailed to user
- `resetPasswordExpires` (Date, optional)

`toJSON()` removes: `password`, `resetPasswordToken`, `resetPasswordExpires`, `tokenVersion` (so API responses never leak these).

---

## 5) Backend: token generation and cookie (`generateTokens.js`)

File: `backend/src/utils/generateTokens.js`

### Cookie options (`COOKIE_OPTIONS`)
- `httpOnly: true`
- `secure: process.env.NODE_ENV === "production"`
- `sameSite: isProduction ? "none" : "lax"`
- `maxAge: 7 days` (7 * 24 * 60 * 60 * 1000)

Used for cookie name: **`refreshToken`**.

### Expiries (from env)
- Access token expiry: `process.env.ACCESS_TOKEN_EXPIRY` (default `"15m"`)
- Refresh token expiry: `process.env.REFRESH_TOKEN_EXPIRY` (default `"7d"`)

### Access token payload (JWT, signed with `ACCESS_TOKEN_SECRET`)
```json
{ "userId": "<id>", "role": "<ADMIN|STUDENT>", "tokenVersion": <number> }
```
Expires per `accessExpiry`.

### Refresh token payload (JWT, signed with `REFRESH_TOKEN_SECRET`)
```json
{ "userId": "<id>", "tokenVersion": <number> }
```
Expires per `refreshExpiry`. This token is **only** stored in the HTTP-only cookie (not returned in JSON body).

### Behavior
`generateTokens(user, res)`:
1. Signs access + refresh JWTs.
2. Sets cookie `refreshToken` via `res.cookie(..., COOKIE_OPTIONS)`.
3. Responds `200` JSON:
```json
{
  "success": true,
  "accessToken": "<jwt>",
  "user": { "id", "name", "email", "role" }
}
```

Used by **login** and **refresh** flows.

---

## 6) Backend: auth middleware

File: `backend/src/middlewares/auth.middleware.js`

### `protect`
1. Reads token from:
   - `Authorization: Bearer <token>`, OR
   - Query param `?token=<token>` (fallback for opening certain files/PDFs in a new tab where headers are inconvenient).
2. If missing → `401` “Not authorized, no token provided”.
3. Verifies JWT with `process.env.ACCESS_TOKEN_SECRET`.
4. Loads user by `decoded.userId`; if missing or `user.isActive === false` → `401`.
5. Compares `decoded.tokenVersion !== user.tokenVersion` → if different, `401` with message like “Session expired or invalidated. Please login again.” (this is how **logout all** / **password reset** force re-login).
6. Sets `req.user = user`, calls `next()`.

### `authorize(...roles)`
- If `req.user.role` not in allowed list → `403`.

---

## 7) Backend: auth controller flows (detailed)

File: `backend/src/controllers/authController.js`

### 7.1 Register — `POST /api/auth/register`
- Body: `{ name, email, password, role? }` (all conceptually required: name, email, password validated).
- If missing name/email/password → `400`.
- Normalizes role to uppercase; if `role === "ADMIN"` → `403` (“Admin registration via public route is restricted”). Allowed public roles: only `["STUDENT"]` (any other non-empty role that is not STUDENT is rejected in practice by this logic).
- Email lowercased + trimmed; rejects if user already exists (`400`).
- Password hashed with `bcryptjs` (`genSalt(10)` + `hash`).
- Creates user via `User.create(...)`.
- Responds `201`:
```json
{ "success": true, "message": "User registered successfully", "userId": "...", "role": "STUDENT" }
```
- On server error → `500`.

### 7.2 Login — `POST /api/auth/login`
- Body: `{ email, password }`; both required (`400` if missing).
- Email normalized; finds user → if none `401 "Invalid credentials"`.
- `bcrypt.compare(password, user.password)`: if false `401 "Invalid password"`.
- If `user.isActive === false` → `403` “Account is deactivated…”.
- On success: calls `generateTokens(user, res)` → sets refresh cookie + returns access token + user JSON.

### 7.3 Refresh — `POST /api/auth/refresh`
- Reads `req.cookies.refreshToken`. If missing → `401`.
- Verifies with `process.env.REFRESH_TOKEN_SECRET`.
- Loads user; if missing/inactive: clears refresh cookie and `401`.
- If `decoded.tokenVersion !== user.tokenVersion`: clears cookie and `401` “Session invalidated. Please log in again.”
- On success: calls `generateTokens(user, res)` (issues **new** access token and **rotates/sets new refresh cookie** via the same helper behavior: it sets cookie again).

**Important:** On any verification/refresh failure in catch, controller clears `refreshToken` cookie and returns `401`.

### 7.4 Forgot password — `POST /api/auth/forgot-password`
- Body: `{ email }` (validated: string, basic regex).
- Normalizes email.
- If user **not found**: still responds `200` with a generic message (prevents email enumeration):
  - “If an account exists, a reset link has been sent to your email.”
- If user found:
  1. Generates random token: `crypto.randomBytes(32).toString("hex")` (sent in email link).
  2. Stores hashed token in DB: `sha256(resetToken)` → `user.resetPasswordToken`, expiry `Date.now() + 15*60*1000` (15 minutes).
  3. Builds reset URL:
     - Prefers `process.env.CLIENT_URL` or `process.env.FRONTEND_URL` (adds `https://` if missing scheme), strips trailing slash.
     - Else uses `req.get("origin")` if present.
     - Else fallback `http://localhost:5173`.
     - Final: `${frontendUrl}/reset-password/${resetToken}`
  4. Sends email via `sendResetLinkEmail(cleanEmail, resetUrl)`.
     - If email sending fails: clears `resetPasswordToken`/`resetPasswordExpires`, saves user, logs error, responds `503` with a friendly message.
- On unexpected error → `500`.

Email transport is configured in `backend/src/utils/sendEmail.js` using Nodemailer (Gmail SMTP style by default: host `SMTP_HOST` or `smtp.gmail.com`, port `SMTP_PORT` or `465`, `secure` default true unless `SMTP_SECURE === "false"`). Requires `EMAIL_USER`, `EMAIL_PASS` (spaces stripped).

### 7.5 Reset password — `POST /api/auth/reset-password/:token`
- Params: `token` (raw token from URL).
- Body: `{ newPassword }` required (`400` if missing).
- Hashes incoming token with SHA-256 and looks up user where:
  - `resetPasswordToken === hashedToken`
  - `resetPasswordExpires > now`
- If not found/expired → `400` “Invalid or expired reset link…”.
- Hashes new password (`bcrypt`, salt 10), sets `user.password = hash`.
- **Invalidates all existing sessions/tokens**: `user.tokenVersion += 1`.
- Clears `resetPasswordToken`, `resetPasswordExpires`, saves user.
- Responds `200` success message.

### 7.6 Logout — `POST /api/auth/logout` (protected)
- Requires `protect` (valid access token). Controller clears cookie `refreshToken` with same `COOKIE_OPTIONS` and returns `200`.

### 7.7 Logout all devices — `POST /api/auth/logout-all` (protected)
- Requires `protect`. Sets `tokenVersion += 1` for `req.user._id`, clears refresh cookie, returns `200`.
- Any existing access tokens with old `tokenVersion` fail `protect` (401). Existing refresh cookies containing old `tokenVersion` fail `refresh` (401, cookie cleared).

---

## 8) Backend: how “protected” API usage works

- Clients send `Authorization: Bearer <accessToken>` for protected routes (e.g. student/admin APIs).
- `protect` verifies JWT, loads user, checks `isActive` and `tokenVersion`, attaches `req.user`.
- Role restrictions use `authorize("ADMIN")`, etc., where applied in other route files (not duplicated here except `protect`/pattern shown in middleware file).

Note: some endpoints may accept `?token=` via `protect` (implemented there) for browser tab/PDF use cases.

---

## 9) Frontend: API layer

### 9.1 Axios instance — `frontend/src/services/axios.js`
- `baseURL: import.meta.env.VITE_API_URL`
- `withCredentials: true` (sends cookies, e.g. `refreshToken`)
- Default header `Content-Type: application/json`
- `setupAxiosInterceptors(store)` must be called once (see `frontend/src/main.jsx`): sets `storeInstance` and registers interceptors.

### 9.2 Request interceptor
- Reads `accessToken` from Redux `state.auth.accessToken`.
- If present, sets `config.headers.Authorization = "Bearer <token>"`.

### 9.3 Response interceptor — automatic refresh on 401
Behavior (simplified):
- On response error:
  - If status is **not 401** → reject.
  - If request was already retried (`_retry`) → reject.
  - If URL includes `/auth/login`, `/auth/register`, or `/auth/refresh` → reject (avoid refresh loops on auth endpoints).
  - Mark request `_retry = true`.

- **Concurrent 401s:** if a refresh is already in progress (`isRefreshing`), the failed request is queued in `refreshSubscribers` and retried after `onRefreshed(newToken)`.
- **Start refresh:** `POST /auth/refresh` (with credentials/cookie). On success:
  - Reads `response.data.accessToken`.
  - Dispatches `{ type: "auth/setAccessToken", payload: newToken }`.
  - Calls `onRefreshed(newToken)` (retries queued requests, then sets `isRefreshing = false`).
  - Retries original request with new `Authorization` header.
- On refresh failure:
  - Sets `isRefreshing = false`, clears subscribers.
  - Dispatches `{ type: "auth/logoutLocal" }`.
  - Rejects error.

### 9.4 Auth API wrappers — `frontend/src/features/auth/authApi.js`
Uses `api` (Axios) with relative paths (so final URL = `VITE_API_URL` + path), e.g.:
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/logout-all`
- `POST /auth/forgot-password` body `{ email }`
- `POST /auth/reset-password/:token` body `{ newPassword }`

---

## 10) Frontend: Redux auth state

### Slice — `frontend/src/features/auth/authSlice.js`
Initial state (conceptually):
- `user`, `accessToken`, `isAuthenticated`, `loading`, `rehydrating` (default `true`), `error`, `success`, `message`.

Reducers:
- `clearAuthError()` clears `error`.
- `clearAuthSuccess()` clears `success`, `message`.
- `setAccessToken(payload)` sets token and `isAuthenticated = true` (used by Axios refresh success).
- `logoutLocal()` resets auth state (used by Axios refresh failure and local logout cleanup paths).

Async thunks (`authThunks.js`) map API calls:
- `registerUser` → `registerApi`
- `loginUser` → `loginApi` (on success stores `user`, `accessToken`, sets authenticated)
- `refreshUser` → `refreshApi` (on success stores user + accessToken; on reject may carry `{ message, status }`)
- `logoutUser` → `logoutApi`
- `logoutAllDevices` → `logoutAllApi`
- `forgotPassword` → `forgotPasswordApi`
- `resetPassword` → `resetPasswordApi`

Notable refresh behavior:
- `refreshUser.fulfilled`: sets `rehydrating = false`, fills user/token, authenticated true.
- `refreshUser.rejected`: sets `rehydrating = false`. If `status === 401` clears auth; **non-401 errors** (network/proxy issues, etc.) do **not** blindly log out in that branch (comment in code explains intent).

### App bootstrap — `frontend/src/App.jsx`
On mount, dispatches `refreshUser()` (so a page refresh can restore session if refresh cookie is valid). Combined with `rehydrating`, UI can wait before redirecting.

---

## 11) End-to-end flows (summary)

### 11.1 Register
1. User submits form → `registerUser` thunk → `POST /api/auth/register`.
2. Backend validates, blocks admin public signup, hashes password, creates user → `201`.
3. Frontend shows success (`success`/`message`) and typically navigates to login (depending on UI).

### 11.2 Login
1. `loginUser` → `POST /api/auth/login` with `{ email, password }`.
2. Backend validates credentials + `isActive`, sets **refresh cookie**, returns **accessToken + user**.
3. Redux stores token/user, `isAuthenticated = true`.
4. Subsequent API calls: Axios attaches `Authorization: Bearer ...` from Redux.

### 11.3 Using protected APIs
- Request interceptor adds Bearer token.
- If token expired → backend returns `401` → Axios tries `POST /api/auth/refresh` (cookie sent) → if ok updates token and retries original request; if not ok logs out locally.

### 11.4 Logout (single session/client intent)
1. `logoutUser` → `POST /api/auth/logout` (protected) → backend clears refresh cookie.
2. Redux clears user/token/auth state.

### 11.5 Logout all devices
1. `logoutAllDevices` → `POST /api/auth/logout-all` (protected) → backend increments `tokenVersion`, clears cookie.
2. All other clients’ access tokens become invalid on next `protect` check; their refresh attempts fail.

### 11.6 Forgot password
1. `forgotPassword(email)` → `POST /api/auth/forgot-password`.
2. Backend always gives a generic success-style message if email format passes flow rules (to avoid user enumeration) but may return `503` if email send fails.
3. User receives email with link: `<frontend>/reset-password/<rawToken>`.

### 11.7 Reset password
1. Frontend calls `resetPassword({ token, newPassword })` → `POST /api/auth/reset-password/:token`.
2. Backend verifies hashed token + expiry, updates password, bumps `tokenVersion`, clears reset fields → `200`.
3. User must log in again (old sessions/tokens invalidated).

---

## 12) Refresh token — deep dive (how it works in this app)

### 12.1 What it is
- **Access token (JWT):** short-lived (default `15m`, env `ACCESS_TOKEN_EXPIRY`). Stored in **Redux** (`state.auth.accessToken`) in the browser. Sent on API calls as `Authorization: Bearer <token>`.
- **Refresh token (JWT):** long-lived (default `7d`, env `REFRESH_TOKEN_EXPIRY`). Stored in an **HTTP-only cookie** named `refreshToken`. The frontend JavaScript does **not** read it; the browser sends it automatically on requests that include credentials (Axios `withCredentials: true`).

The refresh token’s job is to obtain a **new access token** (and the server also sets a **new refresh cookie** in the same flow) when the access token expires, so users are not forced to log in constantly.

### 12.2 Where it is created/set (backend)
- **File:** `backend/src/utils/generateTokens.js` (`generateTokens(user, res)`, exported as default; also exports `COOKIE_OPTIONS`).
- Signs:
  - **Access JWT** (`ACCESS_TOKEN_SECRET`): payload `{ userId, role, tokenVersion }`, expiry from `ACCESS_TOKEN_EXPIRY` or `15m`.
  - **Refresh JWT** (`REFRESH_TOKEN_SECRET`): payload `{ userId, tokenVersion }`, expiry from `REFRESH_TOKEN_EXPIRY` or `7d`.
- Sets cookie `refreshToken` with `COOKIE_OPTIONS`:
  - `httpOnly: true`
  - `secure: process.env.NODE_ENV === "production"`
  - `sameSite: isProduction ? "none" : "lax"`
  - `maxAge: 7 days`
- Responds JSON: `{ success, accessToken, user: { id, name, email, role } }` (refresh token is **not** in the response body).

Called on successful **login** and on successful **refresh** (so each successful refresh **rotates** the refresh cookie by issuing a new one).

### 12.3 Role of `tokenVersion`
- Stored on `User.tokenVersion` (default `0`).
- Embedded in both access and refresh JWTs as `tokenVersion`.
- **`protect` middleware** (`backend/src/middlewares/auth.middleware.js`): after verifying access JWT, loads user and requires `decoded.tokenVersion === user.tokenVersion`; otherwise `401` (“Session expired or invalidated. Please login again.”).
- **`POST /api/auth/refresh`** (`authController.refresh`): verifies refresh JWT, loads user, requires `decoded.tokenVersion === user.tokenVersion`; if not, clears refresh cookie and `401`.
- **Incremented** by:
  - `POST /api/auth/logout-all` (increments for the user).
  - `POST /api/auth/reset-password/:token` (increments after password change).

Effect: old refresh cookies (and old access tokens) from before the bump become invalid.

### 12.4 Backend flow: `POST /api/auth/refresh`
- If no `refreshToken` cookie → `401` (“No refresh token provided, session expired”).
- Verify with `REFRESH_TOKEN_SECRET`. On any verification/error in the catch path: **clear** `refreshToken` cookie and return `401` (e.g. “Session expired or invalidated. Please log in again.”).
- Load user; if missing or `isActive === false`: clear cookie, `401` (“User invalid or inactive”).
- If `tokenVersion` mismatch: clear cookie, `401` (“Session invalidated. Please log in again.”).
- If valid: call `generateTokens(user, res)` → new access token + new refresh cookie set + JSON `{ success, accessToken, user }`.

Route is mounted at `POST /api/auth/refresh` (`backend/src/routes/auth.routes.js`).

### 12.5 Frontend: how the cookie is sent
- Axios instance `frontend/src/services/axios.js`: `withCredentials: true`, so the browser sends cookies on cross-origin requests when allowed (and CORS must allow credentials with an explicit origin).
- The `refresh` call is `api.post("/auth/refresh")` with no body; the browser attaches the `refreshToken` cookie automatically if present and allowed.

### 12.6 Frontend: when refresh runs (automatic)
- **Request interceptor:** attaches `Authorization: Bearer <accessToken>` from Redux for non-refresh flows as usual.
- **Response interceptor** on errors:
  - Ignore if status is not `401`.
  - Ignore if request already retried (`_retry`), or if URL includes `/auth/login`, `/auth/register`, or `/auth/refresh` (prevents loops).
  - Set `_retry = true`.

**If a refresh is already in progress (`isRefreshing`):** the failing request is queued (`refreshSubscribers`). When the refresh completes, queued requests are retried with the new token, then `isRefreshing` is cleared.

**If not refreshing:** set `isRefreshing = true`, call `POST /auth/refresh`.
- **Success:** read `accessToken`, dispatch `auth/setAccessToken`, run `onRefreshed(newToken)` (retry queued requests), retry the original request, then clear refresh-in-progress state after queue drain logic in code.
- **Failure:** clear `isRefreshing`, clear subscribers, dispatch `auth/logoutLocal`, reject the error.

Also `refreshUser` thunk (`frontend/src/features/auth/authThunks.js`) calls `refreshApi()` (`POST /auth/refresh`) — used on app bootstrap (`App.jsx` dispatches `refreshUser()` on mount). On reject, the slice sets `rehydrating = false`; only `status === 401` clears auth, other statuses (network/proxy issues) are treated as non-fatal in that branch per current implementation comments.

### 12.7 When refresh will not work
- Cookie expired (7 days) or deleted by the browser.
- Invalid/tampered JWT or wrong `REFRESH_TOKEN_SECRET` → verify fails → backend clears cookie and returns `401`.
- User missing or `isActive === false` → backend clears cookie and returns `401`.
- `tokenVersion` mismatch (after logout-all or password reset) → backend clears cookie and returns `401`.
- Cookie not sent due to CORS/`SameSite`/`Secure`/HTTPS mismatch in production (e.g. `SameSite=None` requires `Secure` and HTTPS).

### 12.8 High-level timeline
1. **Login** → server sets refresh cookie + returns access token (and user).
2. Client uses access token in `Authorization` header for protected APIs.
3. Access token expires → some API returns `401` → Axios calls `POST /auth/refresh` with cookie → server returns new access token (+ new refresh cookie) → original request retried.
4. If refresh fails → client logs out locally (and server cleared/invalidated cookie as appropriate) → user must log in again.

## 13) Security notes (as implemented)

- Refresh token is **HTTP-only** cookie (not readable by JS), reducing XSS theft risk compared to localStorage — but you still must protect against XSS and CSRF considerations depending on deployment (cookie `sameSite` is `lax` in dev, `none` in production with `secure`).
- Access token kept in **Redux memory** (typical SPA pattern); lost on full reload unless restored via refresh.
- Passwords hashed with **bcrypt**.
- Reset tokens are **random** and only the **SHA-256 hash** is stored; raw token only in email link.
- Reset link expires in **15 minutes**.
- `tokenVersion` enables immediate server-side invalidation for password reset and “logout all”.

---

## 14) Environment variables (common)

Backend (`backend/.env` / hosting env):
- `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`
- `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY` (optional)
- `CLIENT_URL` and/or `FRONTEND_URL` (used for reset link base URL and/or CORS allowance in practice)
- `EMAIL_USER`, `EMAIL_PASS`, optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`
- MongoDB / app vars as required by `connectDB` and rest of app

Frontend:
- `VITE_API_URL` (e.g. `http://localhost:3000/api` depending on your setup — must match backend routes under `/api/...`)

---

## 15) Quick file index

| Purpose | Path |
|--------|------|
| Auth routes | `backend/src/routes/auth.routes.js` |
| Auth controller | `backend/src/controllers/authController.js` |
| JWT/cookie helpers | `backend/src/utils/generateTokens.js` |
| Reset email | `backend/src/utils/sendEmail.js` |
| Protect/authorize | `backend/src/middlewares/auth.middleware.js` |
| User schema | `backend/src/models/User.model.js` |
| Express/CORS/cookies mount | `backend/src/app.js` |
| Server start | `backend/src/server.js` |
| Axios + refresh interceptor | `frontend/src/services/axios.js` |
| Auth API calls | `frontend/src/features/auth/authApi.js` |
| Auth thunks | `frontend/src/features/auth/authThunks.js` |
| Auth slice | `frontend/src/features/auth/authSlice.js` |
| Bootstrap refresh | `frontend/src/App.jsx`, `frontend/src/main.jsx` |

---

*Generated from repository source analysis (auth-related files listed above).*