# ADIRA Project Handover

> **Update, 27 December 2026 — Phase 0 and Phase 1 backend work.** This note supersedes the sections below where they differ.
>
> - The project is in Git. `docs/reference/ADIRA FINAL FRONTEND.html` is the visual reference; do not edit it.
> - Start the backend from `server/` with `npm start`. If Atlas lookups fail with `querySrv ECONNREFUSED`, set `DNS_SERVERS` in `server/.env`.
> - Run `npm test` in `server/`. Database tests use a throwaway local MongoDB (about 600 MB, downloaded once) and never read `server/.env`.
> - Community routes are off unless `COMMUNITY_ENABLED=true`.
> - Linking Google to an existing email account removes its password and ends its sessions, because the email was never verified.
> - Phase 2, on branch `phase-2-onboarding`: `/onboarding`, `/dashboard` (cycle estimate) and `/profile` (name, cycle details, dashboard reminders) are built. The server requires the 13+ confirmation and stores when it was given. `/period` has one-tap start, end and flow buttons and a calendar (`client/src/lib/calendar.js`) for missed periods; logged periods can be corrected or deleted. `/symptoms` takes several entries a day, each with its own time, for today only; every entry can be edited or deleted. `server/scripts/allow-several-logs.js` removes the old one-log-per-day index from a database. `/learn` lists published articles (search, type, topic, saved) and `/learn/:slug` shows one, with bookmarks on both. The 36 articles in `server/content` are not expert-reviewed; 35 are published with that label (see `docs/adira-learn-report.md`; `npm run preview:learn` shows them locally) and are not in any real database; see its README. `/ask` (Ask ADIRA) is a layout only: no AI is connected. The homepage and dashboard say “coming soon” for articles, Ask ADIRA and Community; change that wording when they open. `/insights` charts the last 6 cycles and 30 or 90 days of symptom logs (from 5 logged days), worked out in the browser (`client/src/lib/insights.js`). Theme, language, username and privacy settings have APIs but are left out of the profile until they do something. Agreement to the Terms is not stored.
> - Shared look: colours and sizes are the variables at the top of `client/src/styles/index.css`; form controls live in `client/src/components/form/`. Every page except the homepage uses the `page-app` styles.
> - `profile.statedPeriodDate` keeps the date the user typed in; `lastPeriodDate` is worked out from it and the logged periods. `UnsavedGuard` needs the data router in `client/src/main.jsx`.
> - For hosting, set `TRUST_PROXY` and serve the frontend and API from the same site, or sign-in cookies will not be sent.

> Audit snapshot of the live ADIRA project tree. This document was created as a documentation-only handover. It does not contain environment values, credentials, tokens, database records, or secrets.

## 1. Project status at a glance

ADIRA has a broad Express/Mongoose backend and a React/Vite frontend foundation with the landing page and cookie-based authentication UI. Backend source currently defines authentication, user, cycle, symptom, educational content, bookmark, and community APIs. The React application currently connects only to authentication endpoints; the core tracking and education features do not yet have React pages or API connections.

Source-level implementation is substantially ahead of live verification. Earlier local HTTP checks returned a health 200 but returned 404 for the CSRF-token endpoint and advertised `Authorization` instead of `X-CSRF-Token`. Those responses conflict with the current source. The process serving those requests was not independently identified. MongoDB connectivity results also differed across execution contexts. Do not treat previous HTTP or database results as proof that the current Windows process is running this source.

## 2. Project architecture and structure

The pre-handover audit inventory contained 94 project files, excluding installed `node_modules` trees and generated `client/dist` output. This handover file was created afterward. Main structure:

```text
ADIRA/
├── API.md
├── ARCHITECTURE.md
├── FEATURES.md
├── PROJECT_STRUCTURE.md
├── package.json                 # root mismatch: only Mongoose; no scripts/type
├── package-lock.json
├── server.zip                   # older backend archive; contains server/.env entry
├── node_modules/                # preserved root dependency tree
├── server/
│   ├── .env                     # present; values intentionally not recorded here
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js                # intended backend entry point
│   ├── test/                    # 3 test files
│   └── src/
│       ├── app.js
│       ├── config/              # db.js, passport.js, constants.js
│       ├── controllers/         # auth, user, period, symptom, content, community
│       ├── middlewares/         # auth, CSRF, validation, rate limit, errors
│       ├── models/              # User, CycleLog, SymptomLog, EducationalContent,
│       │                        # Bookmark, Post, Comment, Reaction
│       ├── routes/              # API route registration
│       ├── services/            # auth, user, period, symptom, content, community
│       ├── utils/               # API response/errors, cookies, dates, logging, shutdown
│       └── validators/          # auth, user, period, symptom, content, community
└── client/
    ├── .env.example
    ├── .gitignore
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── index.html
    ├── test/api.test.js
    └── src/
        ├── App.jsx, main.jsx
        ├── assets/hero-illustration.jpg
        ├── components/           # AuthPanel, SiteHeader, SiteFooter, AmbientCanvas
        ├── context/AuthContext.jsx
        ├── layouts/AppLayout.jsx
        ├── lib/api.js
        ├── pages/                # Home, Login, Register, AuthCallback,
        │                         # Dashboard placeholder, NotFound
        ├── routes/               # AppRoutes, ProtectedRoute
        └── styles/index.css
```

`server/package.json` is the canonical backend package. It uses ESM and scripts `start: node server.js`, `dev: nodemon server.js`, and `test: node --test`. `client/` is an independent Vite package. The root package remains present with a separate Mongoose range and root install tree; no root scripts define backend startup.

There is no root-level `server.js`. A command run from the ADIRA root that imports `./server.js` does not target the current backend entry. The intended entry is `server/server.js`, run from the `server/` package context (for example, its package `start` script). The process working directory and actual loaded entry point must be confirmed in the Windows session that owns the listener.

A Git repository was not found at the project root. The nested `server/.gitignore` and `client/.gitignore` exclude `.env` files and retain `.env.example`; the actual tracked status cannot be confirmed without repository metadata. No deployment or CI configuration files were present in the audited tree.

## 3. Existing, missing, and incomplete functionality

### Backend source present

- Authentication: email/password registration and login, JWT cookie issuance, cookie session middleware, logout, `/auth/me`, Google OAuth initiation/callback and OAuth-state checks.
- Users: profile, preferences, privacy, and onboarding endpoints.
- Cycle tracking: create/list/get/update cycle, active cycle, prediction, and flow logging.
- Symptom tracking: create, today, history, update, and delete.
- Education/bookmarks: content feed/article/helpful vote and bookmark list/toggle/remove.
- Community: posts, comments, reactions and associated schemas/services. Community is part of the long-term vision, but remains outside the current MVP critical path.
- Validation, rate limiting, global error handling, date helpers, response/error utilities, and graceful shutdown helpers.

Source presence does not mean live APIs or database-backed flows have passed end-to-end tests.

### Frontend source present

- React/Vite/Tailwind app and responsive ADIRA-styled landing page.
- Login, registration, Google callback, protected dashboard placeholder, and not-found routes.
- Shared fetch client with `credentials: 'include'`, CSRF bootstrap/header handling, and no browser-readable JWT storage or manual Bearer header.
- The prototype visual reference was supplied outside this project folder; the audited root contains the converted React UI and hero image, not the standalone HTML file.

### Missing or incomplete

- React pages and API wiring for profile/onboarding/preferences/privacy, cycle tracking, symptoms, educational content, and bookmarks.
- A real dashboard/workspace; current dashboard is a placeholder.
- A content seed/admin workflow. The content model and read API exist, but no repository seed script or content administration API was found.
- End-to-end tests that exercise browser cookies, CORS, live backend routes, and database-backed API behavior.
- Root-level `server.js` required by the reported root-relative import command.
- Current, implementation-matched project structure and feature documentation in all docs.

## 4. Backend API and frontend integration map

All source routes are mounted below `/api/v1`.

| Backend route family | Source endpoints | Frontend connection |
|---|---|---|
| Health | `GET /health` | No client health check found |
| Auth | `GET /auth/csrf-token`; `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET /auth/me`, `/auth/google`, `/auth/google/callback` | Connected in `api.js`, `AuthContext`, login/register pages and callback route |
| Users | `GET /users/me`; `PATCH /users/me`, `/users/me/preferences`, `/users/me/privacy`; `POST /users/me/onboarding` | Not connected |
| Cycles | `GET/POST /cycles`; `GET /cycles/active`, `/cycles/predictions`, `/cycles/:cycleId`; `PATCH /cycles/:cycleId`; `POST /cycles/:cycleId/flow` | Not connected |
| Symptoms | `GET /symptoms`; `POST /symptoms`; `PATCH/DELETE /symptoms/:logId` | Not connected |
| Content | `GET /content`, `/content/:slug`; `POST /content/:slug/helpful` | Not connected |
| Bookmarks | `GET/POST /bookmarks`; `DELETE /bookmarks/:contentId` | Not connected |
| Community (deferred) | Posts, nested post comments, comment deletion, reactions | No current client feature integration; preserve existing backend code |

The inspected client base URL is `VITE_API_BASE_URL`, with `.env.example` and code fallback set to `http://localhost:5000/api/v1`. No client `.env` or `.env.local` file was present during the audit. The inspected backend `CLIENT_ORIGIN` was present and matched the local Vite origin. A previous live preflight allowed credentials but omitted `X-CSRF-Token`; because that response did not match source, runtime compatibility remains unresolved.

## 5. Authentication and MongoDB status

### Authentication source contract

- Email registration and login return a safe user envelope and set the `adira_session` HttpOnly cookie; the JWT is not intended for frontend JavaScript.
- Cookie policy is API-scoped (`/api/v1`), `SameSite=Lax`, and `Secure` in production.
- `GET /api/v1/auth/csrf-token` issues a signed CSRF token/cookie. State-changing requests must send the matching `X-CSRF-Token` header.
- `GET /api/v1/auth/me` restores the session from the cookie. Logout clears the session and CSRF cookies. Logout also raises the account's `tokenVersion`, so every session of that account ends, including a copied cookie.
- Google OAuth requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL`; those three keys were absent from the inspected local environment, so Google OAuth was disabled there. Source requires verified Google email before account linking.
- `authenticate` updates `lastActiveAt` on authenticated requests, including `/auth/me`; the article GET service also increments view count. These GETs therefore have database write side effects.

### MongoDB verification

- `server/src/config/db.js` explicitly selects `dbName: 'adira'`.
- `server/server.js` waits for MongoDB before listening.
- The required variable names `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRY`, and `CLIENT_ORIGIN` were present in the local server environment; values are intentionally omitted. The URI scheme was recognized as a MongoDB URI.
- User-terminal reports stated MongoDB connected and the health endpoint returned 200. Separate checks from a different execution context saw Atlas SRV/TXT resolver failures and a Mongoose `ECONNREFUSED`. These contexts were not proven to be PID 41828’s runtime. Treat connection stability in the actual Windows backend process as **unverified** until confirmed in that process.
- Earlier HTTP checks reached a service returning health 200, but CSRF 404, legacy “No token provided” auth response, and CORS allowed headers `Content-Type,Authorization`. Those responses conflict with the inspected source. The process behind those responses was not identified.

## 6. Critical bugs, risks, and documentation inconsistencies

### Priority 0 — runtime identity and security

1. Confirm the live listener’s process working directory and loaded entry point. Root-relative `import('./server.js')` points to a file absent from the current ADIRA root. A server listening on port 5000 under that evidence cannot yet be tied to the inspected backend source.
2. Reconcile the observed live CSRF/auth/CORS responses with the current source before relying on frontend authentication.
3. The root `server.zip` includes a `server/.env` archive entry. Its contents were not opened. Treat the archive as secret-bearing and do not share it until reviewed. The archive is also stale: it contains names such as `Passport.js`, `server/env.example`, and `server/gitignore`, unlike the live tree’s lowercase `passport.js`, `.env.example`, and `.gitignore`.

### Priority 1 — project coherence and MVP readiness

4. Root `package.json` and lockfile declare a standalone Mongoose dependency (range differs from `server/`); root has no backend scripts. Keep the approved server package canonical and leave root manifests untouched until their ownership/use is decided.
5. `FEATURES.md` retains older authentication requirements that say registration/login should issue JWTs and has unchecked status boxes for auth work; those entries do not describe current cookie delivery. Current source sets the JWT in an HttpOnly cookie. Google OAuth source exists but is locally disabled because its three configuration variables are absent. `ARCHITECTURE.md` and `PROJECT_STRUCTURE.md` describe planned/older names and frontend libraries (for example Zustand/Axios and `cycle.routes.js`/`post.routes.js`) that do not match the current files. `API.md` has the updated cookie/CSRF contract but should continue to be cross-checked against source.
6. Backend core APIs have no corresponding React feature screens or calls; content has no in-repository seed/admin flow.
7. No Git metadata exists at the project root, preventing verification of tracked-file state.

### Static checks and prior verification

- Static relative-import scan found no unresolved source imports after ignoring code examples in comments. Some comments contain stale import examples, but those are not executed imports.
- Declared dependencies for server and client resolved in the existing installed trees; no installation was performed for this audit.
- Earlier recorded checks: backend tests 17/17 passed; client mocked API tests 5/5 passed; Vite production build passed with a large `AmbientCanvas` chunk warning. Those checks are not live MongoDB or API verification.

## 7. Phase 1 completion checklist

### Completed in source / previously checked

- [x] `server/` owns backend dependencies, ESM setting, scripts, and lockfile.
- [x] MongoDB connection selects `adira` explicitly.
- [x] Backend startup waits for DB before listening; shutdown helper and tests exist.
- [x] Cookie auth, CSRF, exact-origin CORS, validation, rate limiting, and optional Google OAuth are implemented in source.
- [x] Required environment variable names are present without recording their values; Google configuration remains optional and unset locally.
- [x] Server/client dependency declarations and source relative imports passed static resolution checks.
- [x] Existing backend and frontend automated checks were run earlier in the conversation (results above).

### Still required for Phase 1 acceptance

- [ ] **BLOCKED — Runtime identity:** verify the actual Windows listener uses `server/server.js` from the intended `server/` package. This audit shell could not inspect PID 41828 or map it to the listener.
- [x] **PASS — HTTP contract behavior only:** fresh health, CSRF, no-cookie `/auth/me`, missing-CSRF logout, and CORS checks matched current source. These responses are not tied to PID 41828.
- [ ] **BLOCKED — MongoDB same-runtime state:** no Mongoose status or terminal log from PID 41828 was accessible; separate-process checks are not evidence for this item.
- [ ] **BLOCKED — Failure layer:** needs PID 41828 runtime/log evidence; no diagnosis is inferred from another execution context.
- [ ] Review the sensitive `server.zip` handling and root package mismatch without deleting or overwriting files absent approval.
- [ ] Mark Phase 1 complete only after startup, shutdown, and DB connection behavior are verified against the intended runtime—not merely after unit tests pass.

## 8. Recommended implementation roadmap

1. **Runtime identity and startup stabilization:** establish the exact process, working directory, full launch command, and loaded entry. Align operation with `server/package.json`’s backend entry. Do not alter root manifests or terminate a process without explicit approval.
2. **MongoDB connectivity:** in the identified backend runtime, verify SRV/TXT resolution and a read-only ping; confirm `dbName: adira`. Observe disconnect/reconnect behavior long enough to distinguish transient recovery from instability. Do not change credentials or Atlas access settings based only on checks from another runtime.
3. **Live backend contract verification:** check health, CSRF bootstrap, unauthenticated session behavior, invalid-form validation, and CORS preflight. For any authenticated `/auth/me` test, account for its `lastActiveAt` database update. Avoid account creation or other writes without approval.
4. **Backend API verification:** use a controlled non-production/test database before testing database-writing APIs. Verify authentication, validation, ownership isolation, and response envelopes. Record source-level findings separately from live test outcomes.
5. **Core React feature integration:** add profile/onboarding/preferences/privacy, cycle tracking, symptom tracking, educational content, and bookmarks against verified endpoint contracts. Build the dashboard around these core modules while preserving the existing ADIRA visual direction.
6. **Integration and responsive verification:** test credentialed requests, CSRF, protected routing, session restoration, error/loading states, and desktop/mobile layouts against the same verified runtime. Keep Google OAuth marked unavailable until its local configuration is intentionally supplied.
7. **Documentation and deployment readiness:** reconcile `FEATURES.md`, `ARCHITECTURE.md`, and `PROJECT_STRUCTURE.md` with shipped source and the approved scope; document seed/content strategy, environment names, startup, and deployment. Keep production OAuth domains provisional until deployment.
8. **Future phase:** implement Community only after the core MVP is stable, preserving existing community backend functionality until then.

## 9. Continuation notes for the next coding agent

- Treat the live source tree under `server/` and `client/` as authoritative; do not restore files from `server.zip` without proving need and reviewing the archive’s embedded environment file.
- Keep Community deferred. Keep the original standalone HTML visual reference intact; it is outside the audited project root.
- Never print `.env`, connection strings, passwords, JWTs, OAuth secrets, or tokens. Report environment key names and presence only.
- Do not claim API, database, OAuth, or browser success from unit tests or a different process namespace. Record the tested runtime and method for each verification.
- Existing source modifications were not made during this audit; this handover is the only requested new project artifact.


## 10. Phase 1 runtime verification update

### Fresh HTTP evidence (not process-identified)

The latest no-cookie requests through the available HTTP tool path returned:

- `GET /api/v1/health` → HTTP 200.
- `GET /api/v1/auth/csrf-token` → HTTP 200 with a CSRF-token field present. The value was not displayed.
- `GET /api/v1/auth/me` without a session cookie → HTTP 401 with the source-expected missing-session response.
- `POST /api/v1/auth/logout` without a CSRF token → HTTP 403, `CSRF validation failed`; the request was rejected before the logout controller.
- CORS preflight from `http://localhost:5173` → HTTP 204, exact origin allowed, credentials enabled, and `Content-Type,X-CSRF-Token` allowed.

No credentials or cookies were sent; no database records were written. The CSRF bootstrap only issued its response token/cookie. These results show the current responder behaves consistently with the inspected source, but they do not prove that PID 41828 is that responder.

### Process and MongoDB checks

In the available Codex shell, `Get-Process -Id 41828` could not find the PID, the `Win32_Process` CIM query was blocked, and `netstat` showed no local port-5000 entry. The visible desktop session did not expose the backend terminal. This is a process-namespace/access limitation, not evidence that the user-reported Windows process is stopped.

No same-process Mongoose state or terminal logs were available. No separate Mongoose probe was run for this follow-up because it would not verify PID 41828. MongoDB connection and stability in that process therefore remain **BLOCKED**.

### Safe evidence needed from the Windows session

Run the following in a PowerShell window on the same Windows machine. It reports the port owner, process executable, parent PID, and a sanitized entry-point candidate; it does not print the full command line, read `.env`, or contact MongoDB:

```powershell
$listener = @(Get-NetTCPConnection -State Listen -LocalPort 5000 -ErrorAction SilentlyContinue)
if (-not $listener) { Write-Output 'NO_LISTENER_VISIBLE'; return }
$backendPid = $listener[0].OwningProcess
$proc = Get-CimInstance Win32_Process -Filter "ProcessId = $backendPid"
$entryPoint = 'not identified'
if ($proc.CommandLine -match '(?i)import\([''"']?([^''"')]+\.js)') { $entryPoint = $Matches[1] }
elseif ($proc.CommandLine -match '(?i)(?:^|\s)([^\s''"']+\.js)(?:\s|$)') { $entryPoint = $Matches[1] }
[pscustomobject]@{
  Port = $listener[0].LocalPort
  PID = $backendPid
  ParentPID = $proc.ParentProcessId
  Executable = $proc.ExecutablePath
  LoadedEntryPointCandidate = $entryPoint
  PowerShellLocation = (Get-Location).Path
} | Format-List
Get-NetTCPConnection -OwningProcess $backendPid -ErrorAction SilentlyContinue |
  Where-Object { $_.State -eq 'Established' -and $_.RemotePort -eq 27017 } |
  Select-Object State, RemotePort
```

`PowerShellLocation` is the shell's current location, not a guaranteed readout of another process's current directory. Share the original launch terminal's displayed directory as well; if the process directory changed or needs independent confirmation, inspect the existing process's **Image → Current directory** field in an already-installed Process Explorer. Do not install anything for this check.

Also share only the relevant terminal log lines for `MongoDB connected`, `MongoDB disconnected`, `MongoDB reconnected`, or `MongoDB connection failed`, with any host, URI, username, password, token, or other sensitive text redacted. Do not share `.env` contents. A 27017 socket row is transport evidence only; the running process's own connection logs are needed to confirm its Mongoose state.

## 11. Final Phase 1 consolidated handover (authoritative status)

### Consolidated results

| Check | Status | Evidence / scope |
|---|---|---|
| Backend automated checks | PASS (recorded earlier) | 17/17 passed; not live API or DB verification. |
| Client mocked API checks | PASS (recorded earlier) | 5/5 passed; mocked only. |
| Vite production build | PASS with warning (recorded earlier) | Build passed; large AmbientCanvas chunk warning remains. |
| Static import/dependency checks | PASS (recorded earlier) | Relative imports resolved and declared dependencies found in existing installs; no install performed. |
| Auth/CSRF/CORS source | PASS (source inspection) | Cookie auth, CSRF and credentialed exact-origin CORS exist in source; runtime identity unverified. |
| Latest health, CSRF, no-cookie session, missing-CSRF rejection, CORS preflight | PASS (responder only) | 200, 200, 401, 403, 204 respectively; preflight allowed localhost:5173, credentials and Content-Type,X-CSRF-Token. Not tied to an identified PID. |
| Earlier HTTP/source mismatch | FAIL (historical observation only) | Earlier responder returned CSRF 404, legacy Bearer-style auth response and Authorization instead of X-CSRF-Token. Process unidentified; cause remains unverified. |
| Windows listener PID, executable, actual cwd and loaded entry point | BLOCKED | Codex shell could not inspect the reported PID or find its local listener. |
| MongoDB Mongoose state/logs from that same listener | BLOCKED | No same-process state/logs available. Other-context DNS/connection tests do not verify this runtime. |
| Live Google OAuth | BLOCKED / NOT CONFIGURED LOCALLY | Source supports OAuth; local GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL were absent. No flow tested. |
| Database-writing API behavior | NOT TESTED | No records written. /auth/me updates lastActiveAt and article GET increments view count, so treat these GETs as side-effecting. |

No current-runtime defect is confirmed. Phase 1 runtime acceptance is pending the two blocked checks. The exact PowerShell command is in Section 10. Share its output, the launch terminal directory and relevant MongoDB connected/disconnected/reconnected/failed lines from that same terminal; redact host/URI/user/password/token details. Shell location is not proof of process cwd; use already-installed Process Explorer's Image → Current directory if needed. Do not share .env contents. A 27017 socket alone proves transport only.

### Structure gaps and confidence

- **Present/source-inspected:** server/ ESM backend package, separate client/ React/Vite package, backend route/controller/service/model/validator layers, cookie/CSRF source, React landing/auth pages, API client, route shell, and package manifests/lockfiles.
- **Present but incomplete:** dashboard is a placeholder. React feature pages/API integration are absent for profile/onboarding/preferences/privacy, cycles, symptoms, educational content and bookmarks. Those backend APIs are not all live-tested.
- **Missing in audited tree:** root-level server.js (reported root-relative import target), educational content seed/admin workflow, deployment/CI configuration, and browser end-to-end tests covering cookies, CORS, backend and DB.
- **Present but inconsistent:** root package.json/lockfile retain a separate Mongoose dependency and no backend scripts; preserve pending ownership review. FEATURES.md, ARCHITECTURE.md and PROJECT_STRUCTURE.md include stale/planned names or contracts. server.zip is older and contains a server/.env entry; it was not opened and should not be restored/shared without review.
- **Unverified:** Git tracking/recency, actual process cwd/entrypoint, same-process MongoDB stability, live OAuth, DB-backed API behavior and full React parity with ADIRA FINAL FRONTEND.html. Preserve the original HTML unchanged as visual reference.

### Prioritized Phase 2 roadmap and acceptance criteria

Community remains a long-term feature and is deferred until core ADIRA is stable.

| Order | Dependency / work | Acceptance criteria |
|---|---|---|
| 0. Resolve Phase 1 runtime evidence | First; obtain Section 10 PowerShell output and redacted logs. Identify listener PID, executable, actual cwd/entry point and same-process Mongoose state; confirm selected adira DB. | Evidence ties port 5000 to intended server/server.js under server/; same-process startup and MongoDB state documented; mismatch explained; no secrets exposed. |
| 1. Verify backend contracts | Depends on 0. Compare live health, CSRF, CORS, session, validation and auth responses with source. Use isolated test DB/test user for writes. | Each tested endpoint records method, input, status, response and side effects; cookie/CSRF and ownership behavior verified; no production data used. |
| 2. Integrate core React MVP | Depends on verified contracts. Build dashboard and profile/onboarding/preferences/privacy, cycle, symptom, education and bookmark flows using existing design and credentialed/CSRF-aware client. | Each screen handles loading/empty/success/error; data is user-scoped; JWT never stored in browser storage; Community remains out of MVP. |
| 3. Browser security/responsive verification | Depends on 2 and stable test backend. Exercise auth/session/logout, CSRF, protected routes, CORS, ownership isolation, responsive views, console and build. | Browser tests target the identified backend and are distinguished from mocks; no secret exposure; warnings tracked. |
| 4. Documentation/deployment readiness | Depends on verified behavior in 1–3. Reconcile FEATURES.md, ARCHITECTURE.md, PROJECT_STRUCTURE.md and API.md; document package ownership, env key names, content seeding and startup/deployment. Keep production OAuth domains provisional. | Docs match shipped code/contracts; setup/deployment steps reproducible without secrets in docs. |
| Future: Community | Only after core MVP acceptance; preserve current community backend code until then. | Core app accepted and stable; community scope and moderation/safety reviewed separately. |

### Phase 1 final status

Phase 1 is not fully accepted: source audit and recorded automated checks are complete, latest unbound HTTP checks passed, but Windows process identity and same-process MongoDB status remain blocked on user-provided evidence. This is a documentation-only handover update; Phase 2 implementation has not started.

## 12. Phase 1 closure gate and Phase 2 entry criteria

### Closure gate (all required before Phase 1 is accepted)

1. From the user's Windows environment, capture the Section 10 output showing the listener on port 5000, PID, Node executable, and sanitized loaded-entry-point candidate. The entry point must resolve to the intended `server/server.js` package entry; if the regex reports `not identified`, provide only the manually inspected entry-point argument, with secret-like arguments omitted.
2. Confirm the actual process working directory using the original launch terminal's location or an already-installed Process Explorer **Image → Current directory** field. `PowerShellLocation` in a separate shell is not accepted as process cwd evidence.
3. From that same backend process/terminal, provide redacted startup logs showing successful MongoDB connection. Confirm the source-selected database is `adira` using `server/src/config/db.js`; do not run a separate DB probe as a substitute. Provide any disconnect/reconnect/error lines in the same observation window. For a stability claim, observe the same process for at least five minutes with no disconnect/error; if a disconnect occurs, Phase 1 remains open until its cause and recovery are documented.
4. Share only the requested process metadata, sanitized entry-point candidate, terminal/process working directory, established socket summary (if present), and relevant connection status lines. Do not share full command lines, environment values, `.env`, URI, host, account names, tokens, passwords, or secrets.

Until items 1–3 are evidenced, mark listener identity and same-process MongoDB stability **BLOCKED**. A reported connection from a different shell, old log, or unbound HTTP response cannot close these items. The static checks, historical HTTP mismatch, latest responder checks, OAuth status, and untested database-writing APIs retain their separate statuses in Section 11; none substitutes for this gate.

### Phase 2 dependency review

The roadmap in Section 11 is ordered by dependency. Phase 2 work must not begin until the Phase 1 closure gate is met and reviewed. The first Phase 2 task is backend contract verification against the identified, stable runtime. It depends on confirmed process identity and same-process MongoDB connection. Before testing any API that writes data, prepare an isolated non-production database and a controlled test account; do not use a production dataset. Avoid `/auth/me` and article GETs in read-only checks unless their documented write side effects are acceptable. Browser-based feature integration follows only after endpoint contracts, authorization ownership checks, credentialed CORS and CSRF behavior pass. End-to-end checks then depend on that integration and the isolated test environment. Documentation/deployment readiness follows verified behavior. Community remains deferred until the core MVP meets its acceptance criteria, and the standalone HTML remains the visual reference throughout.

## 13. Latest Phase 1 runtime verification attempt

The documented process query was retried from the current Codex execution environment using read-only PowerShell commands:

- **Port 5000 listener — BLOCKED:** `Get-NetTCPConnection -State Listen -LocalPort 5000` showed no listener in this execution environment.
- **Reported PID 41828 — BLOCKED:** `Get-Process -Id 41828` could not access/find the PID; the CIM query was unavailable/blocked. This is an environment visibility limitation, not evidence that the Windows process is stopped.
- **Working directory and loaded entry point — BLOCKED:** without the process handle or output from the original Windows process, neither its actual current directory nor loaded entry point can be proven. The shell's current directory is not a substitute.
- **MongoDB connection and logs from that process — BLOCKED:** its terminal/log stream is not exposed here. No separate database test was run, and no DB writes were made.

Minimum evidence needed from the actual Windows host: run the Section 10 listener/PID/CIM/Get-NetTCPConnection command in the PowerShell session that can see port 5000 and share the resulting `Port`, `PID`, `ParentPID`, `Executable`, sanitized `LoadedEntryPointCandidate`, and established remote-port-27017 fields. Also share the original launch terminal's working directory (or the existing Process Explorer Image → Current directory field) and only the same terminal's MongoDB connected/disconnected/reconnected/failed startup log lines, with all hostnames and credential-like values redacted. Do not share `.env` contents or the full process command line. Until those outputs are supplied, both runtime checks remain **BLOCKED**, not PASS or FAIL.
