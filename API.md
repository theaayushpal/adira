# Adira — API Reference Document

> Version 1.1 — Internal Engineering Reference
> Status: In development | Last updated: July 2026
> Updated to reflect dual authentication: Email/Password + Google OAuth 2.0

---

## Table of Contents

1. [API Overview](#1-api-overview)
2. [Versioning Strategy](#2-versioning-strategy)
3. [Standard Formats](#3-standard-formats)
   - [Request Format](#31-request-format)
   - [Success Response Format](#32-success-response-format)
   - [Error Response Format](#33-error-response-format)
   - [Pagination Format](#34-pagination-format)
4. [Authentication Flow](#4-authentication-flow)
5. [Global Rules](#5-global-rules)
6. [Health Check API](#6-health-check-api)
7. [Authentication APIs](#7-authentication-apis)
8. [User APIs](#8-user-apis)
9. [Period Tracker APIs](#9-period-tracker-apis)
10. [Symptom Tracker APIs](#10-symptom-tracker-apis)
11. [Community — Post APIs](#11-community--post-apis)
12. [Community — Comment APIs](#12-community--comment-apis)
13. [Community — Reaction APIs](#13-community--reaction-apis)
14. [Educational Content APIs](#14-educational-content-apis)
15. [Bookmark APIs](#15-bookmark-apis)
16. [Error Code Reference](#16-error-code-reference)
17. [API Best Practices](#17-api-best-practices)

---

## 1. API Overview

### Base URL

| Environment | Base URL |
|-------------|---------|
| Development | `http://localhost:5000/api/v1` |
| Production  | `https://your-production-domain.com/api/v1` |

> **Note:** The production URL is a placeholder and will be finalised during deployment.

### Quick Reference — All Endpoints

| Method | Route | Purpose | Auth |
|--------|-------|---------|------|
| GET | `/health` | Verify server is running | No |
| POST | `/auth/register` | Register with email and password | No |
| POST | `/auth/login` | Login with email and password | No |
| POST | `/auth/demo` | Sign in to a new temporary account with made-up data. Deleted by the first new demo after 24 hours | No |
| GET | `/auth/csrf-token` | Issue signed CSRF token and cookie | No |
| GET | `/auth/providers` | Report which optional sign-in methods are set up: `{ "google": false }` | No |
| GET | `/auth/google` | Initiate Google OAuth | No |
| GET | `/auth/google/callback` | Google OAuth callback | No |
| POST | `/auth/logout` | Sign out user | Yes |
| GET | `/users/me` | Get current user profile | Yes |
| PATCH | `/users/me` | Update profile fields | Yes |
| PATCH | `/users/me/preferences` | Update notification preferences | Yes |
| PATCH | `/users/me/privacy` | Update privacy settings | Yes |
| POST | `/users/me/delete` | Permanently delete the account and its data. Send `password`, or `confirm: "DELETE"` if the account has none | Yes |
| GET | `/cycles` | Get all cycles for user | Yes |
| POST | `/cycles` | Start a new cycle | Yes |
| GET | `/cycles/active` | Get currently active cycle | Yes |
| GET | `/cycles/:cycleId` | Get a single cycle | Yes |
| PATCH | `/cycles/:cycleId` | End cycle / correct its dates / update notes | Yes |
| DELETE | `/cycles/:cycleId` | Delete a cycle; symptom logs are kept | Yes |
| POST | `/cycles/:cycleId/flow` | Log flow intensity for a day | Yes |
| PATCH | `/cycles/:cycleId/flow/:date` | Edit a flow entry | Yes |
| GET | `/cycles/predictions` | Get next period prediction | Yes |
| GET | `/symptoms` | Get symptom logs (paginated) | Yes |
| POST | `/symptoms` | Create a symptom log for today or a past day | Yes |
| PATCH | `/symptoms/:logId` | Update a symptom log | Yes |
| GET | `/posts` | Get community post feed | Yes |
| POST | `/posts` | Create a new post | Yes |
| GET | `/posts/:postId` | Get a single post | Yes |
| DELETE | `/posts/:postId` | Delete own post | Yes |
| GET | `/posts/:postId/comments` | Get comments for a post | Yes |
| POST | `/posts/:postId/comments` | Add a comment | Yes |
| DELETE | `/comments/:commentId` | Delete own comment | Yes |
| POST | `/reactions` | Toggle a like on a post or comment | Yes |
| GET | `/reactions` | Get like count for a target | Yes |
| GET | `/content` | Get educational content feed | Yes |
| GET | `/content/:slug` | Get a single article | Yes |
| POST | `/content/:slug/helpful` | Vote helpful on an article | Yes |
| GET | `/bookmarks` | Get user's bookmarks | Yes |
| POST | `/bookmarks` | Add a bookmark | Yes |
| DELETE | `/bookmarks/:contentId` | Remove a bookmark | Yes |

---

## 2. Versioning Strategy

All routes are prefixed with `/api/v1`.

**Why explicit versioning from day one:**
- Frontend and backend can be updated independently without breaking live users
- V2 routes (`/api/v2`) can be introduced alongside V1 without removing existing endpoints
- Makes breaking changes safe — deprecate V1 only after V2 adoption is confirmed

**Version lifecycle:**
- `v1` — current, active
- When V2 routes are introduced, V1 remains live for a minimum 3-month deprecation window
- Deprecated versions return a `Deprecation` header warning in responses

---

## 3. Standard Formats

---

### 3.1 Request Format

All JSON request bodies must be sent as `application/json`. Browser requests must use credentials so cookies are sent and accepted. The `adira_session` cookie is HttpOnly, SameSite=Lax, scoped to `/api/v1`, and Secure when `NODE_ENV=production`; no Domain attribute is set. Never expose or store the JWT in frontend JavaScript, localStorage, or sessionStorage.

Every state-changing request (`POST`, `PATCH`, `PUT`, `DELETE`) must include the `X-CSRF-Token` header and matching `adira_csrf` cookie. Obtain a pre-auth token with `GET /api/v1/auth/csrf-token` before registration or login. After registration/login, call the same endpoint again to receive a token bound to the current session cookie. Keep the returned CSRF token in memory and refresh it after reload or expiry. This includes logout and all resource writes.

```
Content-Type: application/json
Cookie: adira_session=<HttpOnly JWT>    ← attached automatically by the browser; do not set this header in JavaScript
```

---

### 3.2 Success Response Format

Every successful response follows this shape — no exceptions.

```json
{
  "success": true,
  "message": "Human-readable description of what happened",
  "data": {}
}
```

| Field | Type | Notes |
|-------|------|-------|
| `success` | Boolean | Always `true` for 2xx responses |
| `message` | String | Plain English description — useful for toasts |
| `data` | Object or Array | The actual payload. Empty object `{}` for actions with no return data |

---

### 3.3 Error Response Format

Every error response follows this shape — no exceptions.

```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": [
    {
      "field": "startDate",
      "message": "startDate is required"
    }
  ]
}
```

| Field | Type | Notes |
|-------|------|-------|
| `success` | Boolean | Always `false` for error responses |
| `message` | String | Top-level error summary |
| `errors` | Array | Validation errors only — empty array `[]` for non-validation errors |

---

### 3.4 Pagination Format

All list endpoints that return multiple documents support pagination.

#### Query Parameters (on all paginated routes)

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | Page number (1-indexed) |
| `limit` | Number | `20` | Items per page — max `50` |

#### Paginated Response Shape

```json
{
  "success": true,
  "message": "Posts retrieved",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 143,
      "totalPages": 8,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```

---

## 4. Authentication Flow

Adira V1 supports email/password and Google OAuth. Both establish the same browser session through the `adira_session` HttpOnly cookie. Google may link to an existing account only when Google reports the email as verified. The JWT is not returned in JSON or exposed to frontend JavaScript.

| Method | Route | How it works |
|--------|-------|-------------|
| Email / Password | `POST /auth/register` + `POST /auth/login` | bcrypt verifies/hashes credentials; the server sets the HttpOnly session cookie and returns a safe user object. |
| Google OAuth 2.0 | `GET /auth/google` + `GET /auth/google/callback` | Browser redirect flow with state validation; verified email is required before account linking; callback sets the session cookie and redirects to the frontend. |

---

### Flow A — Email / Password

1. Browser obtains a CSRF token with `GET /api/v1/auth/csrf-token`.
2. Browser sends register/login with credentials enabled and `X-CSRF-Token`.
3. Server validates input and bcrypt credentials; registration hashes the password.
4. Server sets the HttpOnly `adira_session` cookie and returns the safe user object. The JWT is never returned in JSON; the browser holds it only in the HttpOnly `adira_session` cookie, inaccessible to JavaScript.

### Flow B — Google OAuth 2.0

1. Browser navigates to `GET /api/v1/auth/google`.
2. Server creates a one-time OAuth state value in a short-lived HttpOnly cookie and redirects to Google.
3. Google returns to the configured backend callback; the server validates state and requires a verified email.
4. The server may link an existing account only after that verified-email check, then sets the same HttpOnly session cookie.
5. The browser is redirected to `${CLIENT_ORIGIN}/auth/callback`; the frontend calls `/auth/me` to load the user and choose onboarding or dashboard. No JWT is placed in the redirect URL.

### Flow C — Subsequent requests and CSRF

1. Browser sends API requests with credentials enabled; the session cookie is attached automatically.
2. `GET /auth/me` restores the current user from the cookie.
3. For each state-changing request, the frontend sends the in-memory CSRF token in `X-CSRF-Token`; the server verifies its signature, expiry, matching CSRF cookie, and session binding when an auth cookie is present.
4. Missing/invalid session returns 401; missing/invalid CSRF returns 403.

### JWT Payload

```json
{
  "userId": "64f1a2b3c4d5e6f7a8b9c0d1",
  "email": "user@example.com",
  "role": "user",
  "iat": 1720000000,
  "exp": 1720604800
}
```

The JWT payload is an internal server-side claim set and is identical regardless of auth method. It is never returned to the frontend.

### Token Expiry

| Item | Expiry / handling | Frontend exposure |
|------|--------------------|-------------------|
| Auth JWT | `JWT_EXPIRY`; sent only as an HttpOnly cookie | Never readable by JavaScript |
| CSRF token | Signed, short-lived; refreshed through `/auth/csrf-token` | Memory only; sent in `X-CSRF-Token` |

> **Note:** JWT expiry is configurable through environment variables and may vary between development and production.

> Logout clears the browser cookie. Because the JWT is stateless, logout does not revoke a copied JWT before its expiry; server-side revocation/rotation remains a future enhancement.

---

## 5. Global Rules

### Rate Limiting

| Route Group | Limit |
|-------------|-------|
| `POST /auth/*` | 10 requests per minute per IP |
| `POST /auth/login`, `POST /users/me/delete` | Also 10 failed tries per account in 15 minutes |
| `POST /auth/demo` | Also 10 demos per day per IP |
| `POST /ask` | 20 answers per day per member, 5 for a demo account, 60 per IP |
| All other routes | 100 requests per minute per authenticated user |
| Exceeding limit | Returns `429 Too Many Requests` |

### Input Validation

- All request bodies are validated with `express-validator` before reaching controllers
- Validation failure returns `400 Bad Request` immediately with `errors[]` populated
- String fields are trimmed and sanitised before DB write
- No field is trusted from the client — all IDs are re-verified server-side

### Authorization

- Every protected route verifies `req.user` is set by `authenticate` middleware
- Users can only read/write their own data — controllers scope access from the authenticated `req.user` document (`req.user._id`), never a userId from the request body
- Exception: community posts and educational content are readable by all authenticated users

### Date Handling

- All dates are returned as **ISO 8601 strings**: `"2026-07-04T10:30:00.000Z"`
- Frontend `formatDate` utility handles display formatting
- All date inputs from client must also be ISO 8601. Send calendar dates as `YYYY-MM-DD` in the user's own time zone
- The client sends its IANA time zone in the `X-Timezone` header (e.g. `Asia/Kolkata`). "Today" follows that zone, or UTC when the header is missing or unknown

---

## 6. Health Check API

---

### `GET /health`

**Purpose:** Verify the server is running. Used by deployment platforms (Render, Railway) and monitoring services to confirm the API is live and responsive.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/health` |
| Auth Required | No |

**Request Body:** None

**Query Parameters:** None

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Server is healthy",
  "data": {
    "status": "OK"
  }
}
```

---

## 7. Authentication APIs

---

### `POST /auth/register`

**Purpose:** Create a new account using email and password.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/auth/register` |
| Auth Required | No |

**Request Body**

```json
{
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "password": "MySecurePass123!"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | String | Yes | 2–50 characters |
| `email` | String | Yes | Valid email format, must be unique |
| `password` | String | Yes | Min 8 characters, at least 1 uppercase, 1 number |

**Validation Rules**

| Field | Rule |
|-------|------|
| `name` | 2–50 characters. Cannot be blank. |
| `email` | Valid email format. Lowercased before save. Must not already exist in DB. |
| `password` | Min 8 characters. Must contain at least one uppercase letter and one number. Never returned in any response. |

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Priya Sharma",
      "email": "priya@example.com",
      "avatar": null,
      "username": null,
      "role": "user",
      "authProvider": "local",
      "profile": {
        "onboardingDone": false,
        "cycleLength": 28,
        "periodLength": 5,
        "lastPeriodDate": null
      }
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Missing fields, weak password, invalid email |
| `409` | Email already registered | Duplicate email in DB |

---

### `POST /auth/login`

**Purpose:** Sign in with email and password. Sets an HttpOnly session cookie on success; the response contains only the safe user object.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/auth/login` |
| Auth Required | No |

**Request Body**

```json
{
  "email": "priya@example.com",
  "password": "MySecurePass123!"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `email` | String | Yes | Must match a registered account |
| `password` | String | Yes | Compared against bcrypt hash |

**Validation Rules**

| Field | Rule |
|-------|------|
| `email` | Valid email format. Required. |
| `password` | Required. Min 1 character (full strength rules enforced at register, not login). |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Priya Sharma",
      "email": "priya@example.com",
      "avatar": null,
      "username": "priya_s",
      "role": "user",
      "authProvider": "local",
      "profile": {
        "onboardingDone": true,
        "cycleLength": 28,
        "periodLength": 5,
        "lastPeriodDate": "2026-06-20T00:00:00.000Z"
      }
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Missing email or password |
| `401` | Invalid email or password | Email not found or password mismatch — intentionally vague for security |
| `401` | This account uses Google Sign-In — please login with Google | User exists but `authProvider` is `google`, no password set |

---

### `GET /auth/google`

**Purpose:** Initiate Google OAuth flow. Redirects the user to Google's consent screen.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/auth/google` |
| Auth Required | No |

**Request Body:** None

**Query Parameters:** None

**Response:** HTTP redirect to Google OAuth — not a JSON response.

**Notes:** Start this with full browser navigation, not an XHR call. The server sets a short-lived HttpOnly OAuth-state cookie; Google returns to the configured backend callback, where state is checked before processing the response. If Google OAuth configuration is incomplete, this route returns `503` before redirecting.

---

### `GET /auth/csrf-token`

**Purpose:** Issue a short-lived signed CSRF token and matching `adira_csrf` cookie. Before authentication, the token is valid for register/login only by the endpoint context; after an auth cookie exists, the token is bound to that cookie. The endpoint itself is read-only.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/auth/csrf-token` |
| Auth Required | No (pre-auth bootstrap; token is session-bound when a session cookie is present) |

The response is `{ success, message, data: { csrfToken } }`. The token must be sent in `X-CSRF-Token` and match the cookie.

---

### `GET /auth/google/callback`

**Purpose:** Validate OAuth state and Google verified-email status, set the HttpOnly session cookie, then redirect the browser.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/auth/google/callback` |
| Auth Required | No; OAuth state cookie required |

**Success:** HTTP 302 to `${CLIENT_ORIGIN}/auth/callback`. The frontend then calls `/auth/me` with credentials enabled. No JWT or user credential is placed in the URL or response body.

**Failure:** HTTP 302 to `${CLIENT_ORIGIN}/login?error=google_auth_failed`; the query contains only a non-sensitive error code. If Google OAuth configuration is incomplete, the backend returns `503` before starting the flow.

### `POST /auth/logout`

**Purpose:** Sign out the current user on every device: clears the cookies and ends all sessions of the account.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/auth/logout` |
| Auth Required | Yes |

**Request Body:** None

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": {}
}
```

**Notes:** The endpoint requires authentication and a valid CSRF token. Session tokens issued before sign-out are refused immediately, also when copied.

---

### `GET /auth/me`

**Purpose:** Restore the current browser session and return the authenticated user's safe profile.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/auth/me` |
| Auth Required | Yes — valid `adira_session` cookie |

**Success:** `200 OK`, standard `{ success, message, data: { user } }` envelope. The cookie is sent by the browser; no Bearer header or frontend-readable JWT is used. Missing, invalid, or expired session returns `401`.

---

## 8. User APIs

---

### `GET /users/me`

**Purpose:** Get the full profile of the currently authenticated user.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/users/me` |
| Auth Required | Yes |

**Request Body:** None

**Query Parameters:** None

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "User profile retrieved",
  "data": {
    "user": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Priya Sharma",
      "email": "priya@example.com",
      "avatar": "https://lh3.googleusercontent.com/...",
      "username": "priya_s",
      "role": "user",
      "createdAt": "2026-01-15T08:00:00.000Z",
      "profile": {
        "dateOfBirth": "2000-05-12T00:00:00.000Z",
        "cycleLength": 28,
        "periodLength": 5,
        "lastPeriodDate": "2026-06-20T00:00:00.000Z",
        "onboardingDone": true
      },
      "preferences": {
        "notifications": true,
        "reminderDays": 3,
        "language": "en",
        "theme": "light"
      },
      "privacy": {
        "showInCommunity": true,
        "anonymousPosting": false
      }
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `401` | Unauthorised | Missing or invalid session cookie |
| `404` | User not found | Token valid but user deleted from DB |

---

### `PATCH /users/me`

**Purpose:** Update the current user's editable profile fields.

| Attribute | Value |
|-----------|-------|
| Method | PATCH |
| Route | `/api/v1/users/me` |
| Auth Required | Yes |

**Request Body**

```json
{
  "name": "Priya Sharma",
  "username": "priya_sharma",
  "dateOfBirth": "2000-05-12",
  "cycleLength": 30,
  "periodLength": 6,
  "lastPeriodDate": "2026-06-20"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | String | No | 2–50 chars |
| `username` | String | No | 3–20 chars, alphanumeric + underscores only |
| `dateOfBirth` | Date (ISO) | No | Cannot be in the future |
| `cycleLength` | Number | No | Between 15 and 90 |
| `periodLength` | Number | No | Between 1 and 11 |
| `lastPeriodDate` | Date (ISO) | No | Within the last 6 months. Refused once your latest period is a logged one |
| `avatarId` | String | No | The profile picture: one of `AVATAR_IDS` in `server/src/config/constants.js` |
| `useOwnLengths` | Boolean | No | `true`: estimates use `cycleLength` and `periodLength` even when logged periods have an average |

**Validation Rules**

| Field | Rule |
|-------|------|
| `username` | 3–20 characters. Only letters, numbers, underscores. Must be unique across all users. |
| `dateOfBirth` | Valid ISO date. Must be in the past. User must be at least 13 years old. |
| `cycleLength` | Integer between 15 and 90. |
| `periodLength` | Integer between 1 and 11. Must be less than `cycleLength`. |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Profile updated",
  "data": {
    "user": { "...updated user object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid field values |
| `409` | Username already taken | Duplicate username |
| `409` | Your last period date now comes from the periods you have logged | `lastPeriodDate` sent after a period is logged |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `PATCH /users/me/preferences`

**Purpose:** Update notification preferences.

| Attribute | Value |
|-----------|-------|
| Method | PATCH |
| Route | `/api/v1/users/me/preferences` |
| Auth Required | Yes |

**Request Body**

```json
{
  "notifications": true,
  "reminderDays": 3,
  "language": "en",
  "theme": "dark"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `notifications` | Boolean | No | Master toggle |
| `reminderDays` | Number | No | 1, 2, 3, 5, or 7 |
| `language` | String | No | ISO 639-1 code e.g. `en`, `hi` |
| `theme` | String | No | Enum: `light`, `dark`, `system` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `reminderDays` | Must be one of: `1, 2, 3, 5, 7` |
| `theme` | Must be one of: `light`, `dark`, `system` |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Preferences updated",
  "data": {
    "preferences": {
      "notifications": true,
      "reminderDays": 3,
      "language": "en",
      "theme": "dark"
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid enum value |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `PATCH /users/me/privacy`

**Purpose:** Update privacy settings.

| Attribute | Value |
|-----------|-------|
| Method | PATCH |
| Route | `/api/v1/users/me/privacy` |
| Auth Required | Yes |

**Request Body**

```json
{
  "showInCommunity": false,
  "anonymousPosting": true
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `showInCommunity` | Boolean | No | Hides identity in community |
| `anonymousPosting` | Boolean | No | Sets default post anonymity |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Privacy settings updated",
  "data": {
    "privacy": {
      "showInCommunity": false,
      "anonymousPosting": true
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Non-boolean values |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `POST /users/me/onboarding`

**Purpose:** Complete the onboarding flow and save initial cycle data.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/users/me/onboarding` |
| Auth Required | Yes |

**Request Body**

```json
{
  "cycleLength": 28,
  "periodLength": 5,
  "ageConfirmed": true,
  "lastPeriodDate": "2026-06-20",
  "dateOfBirth": "2000-05-12"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `ageConfirmed` | Boolean | Yes | Must be `true` (13 or older). The time is stored as `profile.ageConfirmedAt` |
| `cycleLength` | Number | No | Defaults to 28 if skipped |
| `periodLength` | Number | No | Defaults to 5 if skipped |
| `lastPeriodDate` | Date | No | Seeds first cycle prediction |
| `dateOfBirth` | Date | No | — |

**Validation Rules**

| Field | Rule |
|-------|------|
| `dateOfBirth` | User must be at least 13 years old. |
| `lastPeriodDate` | Must not be in the future. Must not be more than 6 months (183 days) in the past. |
| `cycleLength` | Integer between 15 and 90 if provided. |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Onboarding complete",
  "data": {
    "onboardingDone": true
  }
}
```

**Notes:** Every cycle field may be left out — this is the "skip" path. Only `ageConfirmed` is required.

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | `ageConfirmed` missing, or lastPeriodDate in future |
| `401` | Unauthorised | Missing or invalid session cookie |

---

## 9. Period Tracker APIs

---

### `GET /cycles`

**Purpose:** Get all cycle logs for the current user, newest first.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/cycles` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `6` | Most UIs show last 6 cycles |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Cycles retrieved",
  "data": {
    "items": [
      {
        "_id": "64f1a2b3c4d5e6f7a8b9c0d2",
        "startDate": "2026-06-20T00:00:00.000Z",
        "endDate": "2026-06-25T00:00:00.000Z",
        "cycleLength": 29,
        "periodLength": 5,
        "flow": [
          { "date": "2026-06-20T00:00:00.000Z", "intensity": "heavy" },
          { "date": "2026-06-21T00:00:00.000Z", "intensity": "heavy" },
          { "date": "2026-06-22T00:00:00.000Z", "intensity": "medium" },
          { "date": "2026-06-23T00:00:00.000Z", "intensity": "light" },
          { "date": "2026-06-24T00:00:00.000Z", "intensity": "spotting" }
        ],
        "phases": {
          "menstrual":  { "start": "2026-06-20T00:00:00.000Z", "end": "2026-06-25T00:00:00.000Z" },
          "follicular": { "start": "2026-06-26T00:00:00.000Z", "end": "2026-07-03T00:00:00.000Z" },
          "ovulation":  { "start": "2026-07-04T00:00:00.000Z", "end": "2026-07-06T00:00:00.000Z" },
          "luteal":     { "start": "2026-07-07T00:00:00.000Z", "end": "2026-07-18T00:00:00.000Z" }
        },
        "notes": "Cramps were bad on day 1",
        "isRegular": true,
        "createdAt": "2026-06-20T08:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 6,
      "totalItems": 8,
      "totalPages": 2,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `POST /cycles`

**Purpose:** Start a new cycle (log period start date).

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/cycles` |
| Auth Required | Yes |

**Request Body**

```json
{
  "startDate": "2026-07-04"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `startDate` | Date (ISO) | Yes | Defaults to today if not provided |
| `time` | String | No | When it started that day, `HH:MM` (24-hour), in the user's own time. Defaults to now for today, otherwise `null` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `startDate` | Must not be in the future. Must not be more than 6 months (183 days) in the past (backdating limit). Must not overlap with an active cycle or a period already logged. |
| `endDate` | Optional: saves a finished period. Required when `startDate` is more than 10 days ago. At most 10 days after `startDate`. |

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Cycle started",
  "data": {
    "cycle": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d3",
      "startDate": "2026-07-04T00:00:00.000Z",
      "endDate": null,
      "cycleLength": null,
      "periodLength": null,
      "flow": [],
      "phases": {},
      "isRegular": null,
      "createdAt": "2026-07-04T09:00:00.000Z"
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Future date, >6 months back, or `endDate` missing |
| `409` | A cycle is already active | `endDate` is null on most recent cycle |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `GET /cycles/active`

**Purpose:** Get the currently active (ongoing) cycle. Returns null data if no active cycle.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/cycles/active` |
| Auth Required | Yes |

**Request Body:** None

**Success Response — `200 OK` (active cycle exists)**

```json
{
  "success": true,
  "message": "Active cycle retrieved",
  "data": {
    "cycle": { "...full cycle object..." }
  }
}
```

**Success Response — `200 OK` (no active cycle)**

```json
{
  "success": true,
  "message": "No active cycle",
  "data": {
    "cycle": null
  }
}
```

---

### `GET /cycles/predictions`

**Purpose:** Get the predicted next period date, ovulation window, and current cycle phase based on the user's cycle history.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/cycles/predictions` |
| Auth Required | Yes |

**Request Body:** None

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Predictions calculated",
  "data": {
    "predictions": {
      "nextPeriodDate": "2026-08-01T00:00:00.000Z",
      "daysUntilNextPeriod": 28,
      "isLate": false,
      "daysLate": 0,
      "ovulationDate": "2026-07-18T00:00:00.000Z",
      "fertileWindowStart": "2026-07-13T00:00:00.000Z",
      "fertileWindowEnd": "2026-07-19T00:00:00.000Z",
      "currentPhase": "follicular",
      "currentCycleDay": 14,
      "averageCycleLength": 28,
      "averagePeriodLength": 5,
      "basedOnCycles": 3,
      "confidence": "high"
    }
  }
}
```

| Field | Notes |
|-------|-------|
| `confidence` | `"high"` (3+ cycles logged), `"medium"` (2 cycles), `"low"` (1 cycle), `"none"` (no cycles) |
| `basedOnCycles` | Number of completed cycles considered (up to 6) |
| `currentPhase` | `menstrual` while a logged period is still going. `null` once the period is late, because the phase is no longer known |
| `averageCycleLength`, `averagePeriodLength` | From the last 6 periods, with newer cycles counting more, or the profile when there are none or `useOwnLengths` is on. The logged averages are always in `loggedCycleLength` and `loggedPeriodLength` |
| `nextPeriodEarliest`, `nextPeriodLatest` | A range for cycles that vary by more than 7 days. `null` for regular cycles, too little data or `useOwnLengths` |
| `isRegular` | Whether the longest and shortest counted cycles are within 7 days. `null` below 2 cycles |
| `uncountedCycles` | Ids of recent periods whose gap was left out of the average |
| `currentPeriodLength` | The real length of the latest period once it has ended, otherwise the average |
| `needsEndDate` | `true` when the latest period started over 11 days ago and has no last day |
| `isLate`, `daysLate` | Set when the predicted date has passed without a new cycle |
| Starting point | The latest logged period, or `lastPeriodDate` from onboarding when nothing newer is logged |

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `200` | No cycle data available | Returns all prediction fields as null |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `GET /cycles/:cycleId`

**Purpose:** Get a single cycle by ID.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/cycles/:cycleId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `cycleId` | ObjectId | Must be a valid MongoDB ObjectId |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Cycle retrieved",
  "data": {
    "cycle": { "...full cycle object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Invalid cycle ID | Malformed ObjectId |
| `403` | Forbidden | Cycle belongs to a different user |
| `404` | Cycle not found | ID doesn't exist |
| `401` | Unauthorised | Missing or invalid session cookie |

---

### `PATCH /cycles/:cycleId`

**Purpose:** End an active cycle or update its notes.

| Attribute | Value |
|-----------|-------|
| Method | PATCH |
| Route | `/api/v1/cycles/:cycleId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `cycleId` | ObjectId | Must be the active cycle |

**Request Body**

```json
{
  "endDate": "2026-07-09",
  "notes": "Cramps were manageable this cycle"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `endDate` | Date (ISO) | No | Marks cycle as complete |
| `time` | String | No | When the period started on `startDate`, `HH:MM`. Can't be later than now when that is today |
| `notes` | String | No | Max 500 chars |

**Validation Rules**

| Field | Rule |
|-------|------|
| (body) | At least one of `startDate`, `endDate`, `time` or `notes` is required. |
| `endDate` | Must be on or after `startDate`. Must not be in the future. Must not be more than 10 days after `startDate`. |
| `notes` | Max 500 characters. |

**On endDate provided:** Server automatically calculates `periodLength`, calculates `cycleLength` from previous cycle's `startDate`, and computes all four phases.

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Cycle updated",
  "data": {
    "cycle": { "...updated cycle object with phases calculated..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | endDate before startDate or in future |
| `403` | Forbidden | Cycle belongs to different user |
| `404` | Cycle not found | — |
| `401` | Unauthorised | — |

---

### `POST /cycles/:cycleId/flow`

**Purpose:** Log flow intensity for a specific day within an active cycle.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/cycles/:cycleId/flow` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `cycleId` | ObjectId | — |

**Request Body**

```json
{
  "date": "2026-07-04",
  "intensity": "heavy"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `date` | Date (ISO) | Yes | The day being logged |
| `intensity` | String | Yes | Enum: `spotting`, `light`, `medium`, `heavy`, `very_heavy` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `date` | Must be on or after cycle `startDate`, and not after its `endDate`. Must not be in the future. |
| `intensity` | Must be one of the five enum values. |

**Notes:** If a flow entry already exists for this date, it is **replaced** (upsert behaviour) — no 409 conflict.

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Flow logged",
  "data": {
    "flow": { "date": "2026-07-04T00:00:00.000Z", "intensity": "heavy" }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Future date, invalid intensity |
| `403` | Forbidden | Cycle belongs to different user |
| `404` | Cycle not found | — |
| `401` | Unauthorised | — |

---

## 10. Symptom Tracker APIs

---

### `POST /symptoms`

**Purpose:** Add a symptom log for today or a past day. A day can have several logs, each with its own time.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/symptoms` |
| Auth Required | Yes |

**Request Body**

```json
{
  "date": "2026-07-04",
  "time": "18:40",
  "physical": {
    "cramps": 3,
    "bloating": true,
    "headache": false,
    "backPain": false,
    "breastTenderness": false,
    "nausea": false,
    "fatigue": 4,
    "acne": false,
    "customSymptoms": ["lower back tension"]
  },
  "emotional": {
    "mood": "irritable",
    "energyLevel": 2,
    "libido": 1,
    "notes": "Feeling drained"
  },
  "lifestyle": {
    "sleep": 7,
    "exercise": false,
    "exerciseType": null,
    "waterIntake": 5,
    "diet": "Light meals"
  }
}
```

**All fields are optional** — partial logs are accepted. Only provided fields are saved.

**Validation Rules**

| Field | Rule |
|-------|------|
| `date` | The user's own date: today (the default) or up to 6 months (183 days) back |
| `time` | The user's own time, `HH:MM` (24-hour), not later than now when the date is today. Defaults to now. Logs saved before times existed have `null` |
| `physical.cramps` | Integer 0–5 |
| `physical.fatigue` | Integer 0–5 |
| `physical.customSymptoms` | Array of strings, max 10 items, each max 50 chars |
| `emotional.mood` | Enum: `happy`, `sad`, `anxious`, `irritable`, `calm`, `energetic`, `low` |
| `emotional.energyLevel` | Integer 0–5 |
| `emotional.libido` | Integer 0–5 |
| `emotional.notes` | Max 500 chars |
| `lifestyle.sleep` | Number 0–24 |
| `lifestyle.waterIntake` | Integer 0–30 |
| `lifestyle.diet` | Max 200 chars |

**Server behaviour:** Automatically checks for a `cycle_log` on that date and sets `cycleLogId` if found.

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Symptom log created",
  "data": {
    "log": { "...full log object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid field values |
| `401` | Unauthorised | — |

---

### `PATCH /symptoms/:logId`

**Purpose:** Update an existing symptom log. `date` and `time` can be changed too.

| Attribute | Value |
|-----------|-------|
| Method | PATCH |
| Route | `/api/v1/symptoms/:logId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `logId` | ObjectId | Must belong to current user |

**Request Body:** Same shape as `POST /symptoms` — only include fields to update. Unincluded fields are preserved as-is.

**Validation Rules:** Same as `POST /symptoms`.

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Symptom log updated",
  "data": {
    "log": { "...updated log object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid field values |
| `403` | Forbidden | Log belongs to different user |
| `404` | Log not found | — |
| `401` | Unauthorised | — |

---

### `GET /symptoms`

**Purpose:** Get paginated symptom log history for the current user.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/symptoms` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `30` | Logs per page, newest first. A day can have several |
| `startDate` | Date | — | Filter from this date |
| `endDate` | Date | — | Filter to this date |
| `cycleLogId` | ObjectId | — | Filter by cycle |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Symptom history retrieved",
  "data": {
    "items": [ { "...log objects..." } ],
    "pagination": { "...pagination object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Invalid date range | startDate after endDate |
| `401` | Unauthorised | — |

---

## 11. Community — Post APIs

> Postponed. All Community routes (sections 11–13) return `404` unless the server runs with `COMMUNITY_ENABLED=true`.

---

### `GET /posts`

**Purpose:** Get the paginated community post feed.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/posts` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `20` | — |
| `category` | String | — | Filter: `question`, `story`, `tip`, `rant`, `support` |
| `tag` | String | — | Filter by single tag |
| `sort` | String | `latest` | Options: `latest`, `top_likes`, `top_comments` |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Posts retrieved",
  "data": {
    "items": [
      {
        "_id": "64f1a2b3c4d5e6f7a8b9c0d5",
        "title": "Does anyone else feel exhausted before their period?",
        "body": "I've been tracking for 3 months and...",
        "category": "question",
        "tags": ["fatigue", "pms"],
        "isAnonymous": false,
        "author": {
          "_id": "64f1a2b3c4d5e6f7a8b9c0d1",
          "username": "priya_s",
          "avatar": "https://..."
        },
        "stats": {
          "viewCount": 142,
          "commentCount": 18,
          "likeCount": 34
        },
        "isLiked": true,
        "createdAt": "2026-07-01T10:00:00.000Z"
      }
    ],
    "pagination": { "...pagination object..." }
  }
}
```

**Notes:**
- `author` is `null` when `isAnonymous: true` — authorId is never sent
- `isLiked` — `true` if the current user has liked this post, `false` otherwise

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Invalid category | Not in enum |
| `401` | Unauthorised | — |

---

### `POST /posts`

**Purpose:** Create a new community post.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/posts` |
| Auth Required | Yes |

**Request Body**

```json
{
  "title": "Does anyone else feel exhausted before their period?",
  "body": "I've been tracking for 3 months and the fatigue before my period is intense. Any tips?",
  "category": "question",
  "tags": ["fatigue", "pms"],
  "isAnonymous": false
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `title` | String | Yes | 5–150 chars |
| `body` | String | Yes | 10–5000 chars |
| `category` | String | Yes | Enum: `question`, `story`, `tip`, `rant`, `support` |
| `tags` | Array | No | Max 5 tags, each max 30 chars |
| `isAnonymous` | Boolean | No | Defaults to `users.privacy.anonymousPosting` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `title` | 5–150 characters. Cannot be blank or whitespace only. |
| `body` | 10–5000 characters. |
| `category` | Required. Must be one of the five enum values. |
| `tags` | Max 5 items. Each tag max 30 chars, lowercase, no special chars. |

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Post created",
  "data": {
    "post": { "...full post object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid field values |
| `401` | Unauthorised | — |

---

### `GET /posts/:postId`

**Purpose:** Get a single post by ID. Increments view count.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/posts/:postId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `postId` | ObjectId | — |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Post retrieved",
  "data": {
    "post": { "...full post object including body..." }
  }
}
```

**Notes:** View count is incremented server-side. Not debounced in V1 — one increment per request.

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Invalid post ID | Malformed ObjectId |
| `404` | Post not found | — |
| `401` | Unauthorised | — |

---

### `DELETE /posts/:postId`

**Purpose:** Delete own post (hard delete in V1).

| Attribute | Value |
|-----------|-------|
| Method | DELETE |
| Route | `/api/v1/posts/:postId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `postId` | ObjectId | Must belong to current user |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Post deleted",
  "data": {}
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `403` | Forbidden | Post belongs to different user |
| `404` | Post not found | — |
| `401` | Unauthorised | — |

---

## 12. Community — Comment APIs

---

### `GET /posts/:postId/comments`

**Purpose:** Get all comments for a post. Single-level only — no nested replies in V1.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/posts/:postId/comments` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `postId` | ObjectId | — |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `20` | — |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Comments retrieved",
  "data": {
    "items": [
      {
        "_id": "64f1a2b3c4d5e6f7a8b9c0d6",
        "body": "Yes! Iron deficiency can cause this — worth checking with a doctor.",
        "isAnonymous": false,
        "author": {
          "_id": "64f1a2b3c4d5e6f7a8b9c0d7",
          "username": "wellness_ananya",
          "avatar": "https://..."
        },
        "likeCount": 7,
        "isLiked": false,
        "createdAt": "2026-07-01T11:30:00.000Z"
      }
    ],
    "pagination": { "...pagination object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `404` | Post not found | — |
| `401` | Unauthorised | — |

---

### `POST /posts/:postId/comments`

**Purpose:** Add a comment to a post.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/posts/:postId/comments` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `postId` | ObjectId | — |

**Request Body**

```json
{
  "body": "Yes! Iron deficiency can cause this — worth checking with a doctor.",
  "isAnonymous": false
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `body` | String | Yes | 1–1000 chars |
| `isAnonymous` | Boolean | No | Defaults to `false` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `body` | 1–1000 characters. Cannot be blank. |

**Server behaviour:** Atomically increments `posts.stats.commentCount` via `$inc`.

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Comment added",
  "data": {
    "comment": { "...full comment object..." }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Empty body or too long |
| `404` | Post not found | — |
| `401` | Unauthorised | — |

---

### `DELETE /comments/:commentId`

**Purpose:** Delete own comment (hard delete in V1).

| Attribute | Value |
|-----------|-------|
| Method | DELETE |
| Route | `/api/v1/comments/:commentId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `commentId` | ObjectId | Must belong to current user |

**Server behaviour:** Atomically decrements `posts.stats.commentCount` via `$inc` with value `-1`.

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Comment deleted",
  "data": {}
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `403` | Forbidden | Comment belongs to different user |
| `404` | Comment not found | — |
| `401` | Unauthorised | — |

---

## 13. Community — Reaction APIs

---

### `POST /reactions`

**Purpose:** Toggle a like on a post or comment. If the user has not liked the target — adds a like. If the user has already liked it — removes the like (toggle off).

> **V1 scope:** Only a single `like` reaction is supported in V1. Additional reaction types (e.g. heart, hug, relate) may be introduced in V2 if required.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/reactions` |
| Auth Required | Yes |

**Request Body**

```json
{
  "targetId": "64f1a2b3c4d5e6f7a8b9c0d5",
  "targetType": "post"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `targetId` | ObjectId | Yes | ID of the post or comment |
| `targetType` | String | Yes | Enum: `post`, `comment` |

**Validation Rules**

| Field | Rule |
|-------|------|
| `targetType` | Must be `post` or `comment` |
| `targetId` | Must be a valid ObjectId and must exist in the appropriate collection |

**Server behaviour:** Atomically updates the denormalized `likeCount` on the post or comment via `$inc`.

**Success Response — `200 OK` (like added)**

```json
{
  "success": true,
  "message": "Liked",
  "data": {
    "action": "added",
    "isLiked": true,
    "targetId": "64f1a2b3c4d5e6f7a8b9c0d5",
    "targetType": "post"
  }
}
```

**Success Response — `200 OK` (like removed — toggled off)**

```json
{
  "success": true,
  "message": "Unliked",
  "data": {
    "action": "removed",
    "isLiked": false,
    "targetId": "64f1a2b3c4d5e6f7a8b9c0d5",
    "targetType": "post"
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Validation failed | Invalid targetType or malformed targetId |
| `404` | Target not found | targetId doesn't exist |
| `401` | Unauthorised | — |

---

### `GET /reactions`

**Purpose:** Get the like count for a specific post or comment, and whether the current user has liked it.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/reactions` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Required | Notes |
|-----------|------|----------|-------|
| `targetId` | ObjectId | Yes | — |
| `targetType` | String | Yes | Enum: `post`, `comment` |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Likes retrieved",
  "data": {
    "likeCount": 34,
    "isLiked": true
  }
}
```

**Notes:** `isLiked` is `false` if the current user has not liked the target.

> **V2:** If additional reaction types are introduced, the response shape will be extended to include per-type counts alongside the existing `likeCount`.

---

## 14. Educational Content APIs

---

### `GET /content`

**Purpose:** Get the paginated educational content feed.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/content` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `12` | — |
| `type` | String | — | Enum: `myth_vs_reality`, `article`, `faq`, `tip` |
| `category` | String | — | Enum: `menstrual_health`, `ayurveda`, `history_culture`, `wellness`, `reading` |
| `search` | String | — | Everyday words, best matches first. Looks in the title, tags, summary and text, and knows common other names (PCOD, period pain) |
| `sort` | String | `latest` | Options: `latest`, `most_viewed`, `most_helpful` |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Content retrieved",
  "data": {
    "items": [
      {
        "_id": "64f1a2b3c4d5e6f7a8b9c0d8",
        "type": "myth_vs_reality",
        "title": "Can you swim during your period?",
        "slug": "can-you-swim-during-your-period",
        "summary": "The myth that water stops your period is not accurate. Here is what science says.",
        "category": "menstrual_health",
        "status": "published",
        "reviewedBy": "Reviewer name, role",
        "reviewedOn": "2026-05-09T00:00:00.000Z",
        "updatedOn": "2026-05-08T00:00:00.000Z",
        "tags": ["swimming", "myths", "exercise"],
        "readTime": 4,
        "media": {
          "thumbnail": "https://res.cloudinary.com/..."
        },
        "stats": {
          "viewCount": 2140,
          "bookmarkCount": 88,
          "helpfulCount": 203
        },
        "isBookmarked": false,
        "publishedAt": "2026-05-10T00:00:00.000Z"
      }
    ],
    "pagination": { "...pagination object..." }
  }
}
```

**Notes:** `isBookmarked` — whether the current user has bookmarked this article.

---

### `GET /content/:slug`

**Purpose:** Get a single article by slug. Increments view count.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/content/:slug` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `slug` | String | URL-friendly identifier e.g. `can-you-swim-during-your-period` |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Article retrieved",
  "data": {
    "article": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d8",
      "type": "myth_vs_reality",
      "title": "Can you swim during your period?",
      "slug": "can-you-swim-during-your-period",
      "body": "## The Myth\n\nMany people believe that...",
      "summary": "...",
      "category": "menstrual_health",
        "status": "published",
        "reviewedBy": "Reviewer name, role",
        "reviewedOn": "2026-05-09T00:00:00.000Z",
        "updatedOn": "2026-05-08T00:00:00.000Z",
      "tags": ["swimming", "myths", "exercise"],
      "readTime": 4,
      "media": {
        "thumbnail": "https://...",
        "banner": "https://..."
      },
      "stats": {
        "viewCount": 2141,
        "bookmarkCount": 88,
        "helpfulCount": 203
      },
      "isBookmarked": false,
      "hasVotedHelpful": false,
      "publishedAt": "2026-05-10T00:00:00.000Z",
      "relatedArticles": [
        {
          "title": "Exercise and your cycle",
          "slug": "exercise-and-your-cycle",
          "summary": "...",
          "readTime": 5,
          "media": { "thumbnail": "https://..." }
        }
      ]
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `404` | Article not found | Slug doesn't exist or not published |
| `401` | Unauthorised | — |

---

### `POST /content/:slug/helpful`

**Purpose:** Vote "Was this helpful?" on an article. One vote per user per article. Calling again toggles the vote off.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/content/:slug/helpful` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `slug` | String | — |

**Request Body:** None

**Success Response — `200 OK` (vote added)**

```json
{
  "success": true,
  "message": "Marked as helpful",
  "data": { "action": "added", "helpfulCount": 204 }
}
```

**Success Response — `200 OK` (vote removed)**

```json
{
  "success": true,
  "message": "Removed helpful vote",
  "data": { "action": "removed", "helpfulCount": 203 }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `404` | Article not found | — |
| `401` | Unauthorised | — |

---

## 15. Bookmark APIs

---

### `GET /bookmarks`

**Purpose:** Get all bookmarked articles for the current user.

| Attribute | Value |
|-----------|-------|
| Method | GET |
| Route | `/api/v1/bookmarks` |
| Auth Required | Yes |

**Query Parameters**

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `page` | Number | `1` | — |
| `limit` | Number | `12` | — |

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Bookmarks retrieved",
  "data": {
    "items": [
      {
        "_id": "64f1a2b3c4d5e6f7a8b9c0d9",
        "contentId": {
          "_id": "64f1a2b3c4d5e6f7a8b9c0d8",
          "title": "Can you swim during your period?",
          "slug": "can-you-swim-during-your-period",
          "summary": "...",
          "readTime": 4,
          "type": "myth_vs_reality",
          "media": { "thumbnail": "https://..." }
        },
        "createdAt": "2026-06-15T09:00:00.000Z"
      }
    ],
    "pagination": { "...pagination object..." }
  }
}
```

---

### `POST /bookmarks`

**Purpose:** Bookmark an article.

| Attribute | Value |
|-----------|-------|
| Method | POST |
| Route | `/api/v1/bookmarks` |
| Auth Required | Yes |

**Request Body**

```json
{
  "contentId": "64f1a2b3c4d5e6f7a8b9c0d8"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `contentId` | ObjectId | Yes | Must reference a published article |

**Server behaviour:** Atomically increments `educational_content.stats.bookmarkCount` via `$inc`.

**Success Response — `201 Created`**

```json
{
  "success": true,
  "message": "Article bookmarked",
  "data": {
    "bookmark": {
      "_id": "64f1a2b3c4d5e6f7a8b9c0d9",
      "contentId": "64f1a2b3c4d5e6f7a8b9c0d8",
      "createdAt": "2026-07-04T10:00:00.000Z"
    }
  }
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `400` | Invalid content ID | Malformed ObjectId |
| `404` | Article not found | contentId doesn't exist or not published |
| `409` | Already bookmarked | Duplicate bookmark attempt |
| `401` | Unauthorised | — |

---

### `DELETE /bookmarks/:contentId`

**Purpose:** Remove a bookmark by the article's contentId.

| Attribute | Value |
|-----------|-------|
| Method | DELETE |
| Route | `/api/v1/bookmarks/:contentId` |
| Auth Required | Yes |

**Path Parameters**

| Parameter | Type | Notes |
|-----------|------|-------|
| `contentId` | ObjectId | The article being unbookmarked |

**Server behaviour:** Atomically decrements `educational_content.stats.bookmarkCount` via `$inc` with value `-1`.

**Success Response — `200 OK`**

```json
{
  "success": true,
  "message": "Bookmark removed",
  "data": {}
}
```

**Error Responses**

| Status | Message | When |
|--------|---------|------|
| `404` | Bookmark not found | User hasn't bookmarked this article |
| `401` | Unauthorised | — |

---

## 16. Error Code Reference

| HTTP Status | Code | Meaning | Common Causes |
|-------------|------|---------|---------------|
| `400` | Bad Request | Input validation failed | Missing required field, wrong type, out-of-range value |
| `401` | Unauthorised | Not authenticated | Missing or invalid session cookie, expired session |
| `403` | Forbidden | Authenticated but not allowed | Trying to edit another user's data |
| `404` | Not Found | Resource doesn't exist | Wrong ID, unpublished content, deleted record |
| `409` | Conflict | Duplicate or conflicting state | Username taken, log already exists today, already bookmarked |
| `422` | Unprocessable Entity | Request understood but semantically wrong | cycleLength less than periodLength |
| `429` | Too Many Requests | Rate limit exceeded | Too many requests in a short window |
| `500` | Internal Server Error | Unhandled server failure | DB connection lost, unhandled exception |

---

## 17. API Best Practices

### Naming Conventions

| Rule | Example |
|------|---------|
| Routes are lowercase, hyphen-separated | `/posts/:postId/comments` ✅ not `/Posts/:PostId/Comments` |
| Use nouns for resources, not verbs | `/cycles` ✅ not `/getCycles` |
| Nested routes for owned resources | `/posts/:postId/comments` ✅ |
| Flat routes for cross-resource actions | `/reactions` ✅ not `/posts/:postId/reactions` (likes apply to both posts and comments) |
| Use PATCH not PUT | PATCH for partial updates — never require the full object |

### Security Practices

| Practice | Implementation |
|---------|---------------|
| Never trust client-provided userId | Use the authenticated `req.user` document (its `_id`), not an ID from the request body |
| Re-verify ownership on every write | Scope each query to the authenticated user ID before update/delete |
| Sanitise all string inputs | Trim + sanitise via express-validator before DB write |
| Never expose internal fields | Strip `__v`, `googleId` from all API responses |
| Validate ObjectId format | Check `mongoose.Types.ObjectId.isValid()` before DB query |

### Performance Practices

| Practice | Implementation |
|---------|---------------|
| Paginate all list endpoints | No endpoint returns an unbounded array |
| Use `select()` to limit fields | Never return full documents when partial is sufficient |
| Use `lean()` on read queries | Returns plain JS objects, not Mongoose documents — faster |
| Use `$inc` for counters | Never read-then-write for counts — atomic increment only |
| Index all filter/sort fields | See `docs/DATABASE.md` for full index strategy |

### Response Consistency Rules

| Rule | Detail |
|------|--------|
| Always wrap in `{ success, message, data }` | No bare objects or arrays ever returned |
| `data` is always an object | Never `"data": []` — use `"data": { "items": [] }` |
| Messages are human-readable | Written for the frontend to display if needed |
| `isAnonymous` posts — strip author | Never return `authorId` or `author` when `isAnonymous: true` |
| Dates always ISO 8601 | `"2026-07-04T10:30:00.000Z"` — never timestamps |
| IDs always as strings | MongoDB ObjectId serialises as string in JSON automatically |

### V2 Additions (Not in V1)

| Feature | When to Add |
|---------|------------|
| Refresh token endpoint (`POST /auth/refresh`) | When 7-day JWT feels too short for UX |
| Password reset flow (`POST /auth/forgot-password`, `POST /auth/reset-password`) | When email service is integrated |
| Admin content creation (`POST /content`) | When admin panel is built |
| Image upload endpoints | When Cloudinary is integrated |
| Moderation endpoints (`PATCH /posts/:id/flag`) | When moderation panel is built |
| Nested comment replies | When community grows and demands threading |
| Notification endpoints (`GET /notifications`) | When push notification system is set up |
| AI insights endpoint (`GET /insights`) | When 3+ months of data exists for users |

---

*Adira API.md — v1.0 | Final pre-development planning document*
*Next step: Begin Phase 1 backend development — see docs/ARCHITECTURE.md §8*
