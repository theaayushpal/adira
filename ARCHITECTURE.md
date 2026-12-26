# Adira — System Architecture Document

> Version 1.2 — Internal Engineering Reference
> Status: In development | Last updated: July 2026
> Changelog: Simplified for MVP — docs folder, simple JWT, no admin panel, no nested comments, no moderation, no soft delete, Cloudinary moved to V2
> v1.2: Added dual authentication — Email/Password (bcrypt) + Google OAuth 2.0

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Technology Stack](#2-technology-stack)
3. [Complete Folder Structure](#3-complete-folder-structure)
   - [Root](#31-root)
   - [Backend](#32-backend-server)
   - [Frontend](#33-frontend-client)
4. [Backend Architecture](#4-backend-architecture)
   - [Request Lifecycle](#41-request-lifecycle)
   - [Layer Responsibilities](#42-layer-responsibilities)
   - [Middleware Chain](#43-middleware-chain)
   - [Authentication Flow](#44-authentication-flow)
   - [Error Handling Strategy](#45-error-handling-strategy)
5. [Frontend Architecture](#5-frontend-architecture)
   - [Component Hierarchy](#51-component-hierarchy)
   - [State Management Strategy](#52-state-management-strategy)
   - [Routing Structure](#53-routing-structure)
   - [Data Fetching Strategy](#54-data-fetching-strategy)
6. [Communication Between Frontend and Backend](#6-communication-between-frontend-and-backend)
7. [Environment Configuration](#7-environment-configuration)
8. [Development Order](#8-development-order)
9. [Deployment Architecture](#9-deployment-architecture)
10. [Architectural Decisions](#10-architectural-decisions)

---

## 1. Architecture Overview

Adira follows a classic **MERN stack** architecture with a clean separation between client and server. The backend is a RESTful API. The frontend is a single-page React application. They communicate exclusively over HTTP/JSON.

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (React)                        │
│               Vercel — frontend domain TBD                   │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTPS / REST API
                             │ JSON request + response
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                    SERVER (Express.js)                        │
│                Render — API domain TBD                       │
│                                                              │
│   Routes → Middleware → Controllers → Services → Models      │
└────────────────────────────┬────────────────────────────────┘
                             │ Mongoose ODM
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                  DATABASE (MongoDB Atlas)                     │
│              8 Collections — see docs/DATABASE.md            │
└─────────────────────────────────────────────────────────────┘
                             │
                             ▼
                ┌─────────────────────┐
                │   Google OAuth 2.0  │
                │   (Authentication)  │
                └─────────────────────┘

  ┌─────────────────────────────────────────────────────┐
  │  V2 — Cloudinary (image uploads) · Sentry (errors)  │
  └─────────────────────────────────────────────────────┘
```

### Design Principles

| Principle | How Adira Applies It |
|-----------|---------------------|
| **Separation of concerns** | Routes, controllers, services, and models are strictly separate layers |
| **Single responsibility** | Each file does one thing — one controller per resource, one service per domain |
| **Fail loudly in dev, fail gracefully in prod** | Detailed errors locally, sanitised user-facing errors in production |
| **Stateless API** | No server-side sessions; JWT is carried in an HttpOnly cookie, with CSRF protection on writes |
| **Feature-based frontend structure** | Code organised by feature, not by file type |

---

## 2. Technology Stack

### Backend

| Layer | Technology | Why |
|-------|-----------|-----|
| Runtime | Node.js 20 LTS | Stable, widely deployed, async I/O |
| Framework | Express.js | Minimal, flexible, well-understood |
| Database | MongoDB Atlas | Document model fits cycle + symptom data naturally |
| ODM | Mongoose | Schema validation, middleware hooks, clean query API |
| Authentication | Passport.js (Google OAuth 2.0) + bcryptjs | Google OAuth for social login; bcrypt for email/password hashing |
| Token handling | jsonwebtoken | Single JWT set in an HttpOnly cookie on login; verified per protected request and never returned in JSON |
| Input validation | express-validator | Declarative validation at the route layer |
| Security headers | Helmet.js | Sets safe HTTP headers in one line |
| Rate limiting | express-rate-limit | Per-route rate limiting |
| CORS | cors | Controlled cross-origin access |
| Environment | dotenv | Secret management per environment |
| Logging | Morgan (dev) + Winston (prod) | Request logging + structured error logging |

### Frontend

| Layer | Technology | Why |
|-------|-----------|-----|
| Framework | React 18 | Component model, concurrent features |
| Build tool | Vite | Fast dev server, optimised production builds |
| Routing | React Router v6 | Declarative routing, nested layouts |
| Server state | TanStack Query v5 | Caching, background refetch, optimistic updates |
| Global state | Zustand | Lightweight, no boilerplate, replaces Redux for this scale |
| Styling | Tailwind CSS | Utility-first, consistent design system |
| UI components | shadcn/ui | Accessible, unstyled base components |
| Forms | React Hook Form + Zod | Performant forms with schema validation |
| HTTP client | Axios | Credentialed requests, CSRF header handling, consistent error handling |
| Animations | Framer Motion | Page transitions, micro-interactions |
| Calendar | react-calendar or custom | Cycle calendar rendering |
| Markdown | react-markdown | Educational Hub content rendering |
| Date handling | date-fns | Lightweight, tree-shakeable date utilities |
| Icons | Lucide React | Consistent, clean icon set |

---

## 3. Complete Folder Structure

---

### 3.1 Root

```
adira/
├── client/                  # React frontend application
├── server/                  # Express backend application
├── docs/                    # All project documentation lives here
│   ├── DATABASE.md          # MongoDB schema architecture
│   ├── FEATURES.md          # Product feature specification
│   ├── ARCHITECTURE.md      # This document
│   └── API.md               # API routes reference (to be created)
├── .gitignore
├── .env.example             # Template for required environment variables
└── README.md                # Project overview and setup instructions
```

> `client/` and `server/` are completely independent. They share no code, no `node_modules`, no `package.json`. This is intentional — they can be deployed separately and scaled independently.
>
> All documentation lives in `docs/` — keeps the root clean and makes it obvious where to look for project references.

---

### 3.2 Backend — `server/`

```
server/
│
├── src/
│   │
│   ├── config/                        # App-wide configuration
│   │   ├── db.js                      # MongoDB Atlas connection via Mongoose
│   │   ├── passport.js                # Google OAuth strategy setup
│   │   └── constants.js              # App-wide enums and magic strings
│   │
│   ├── models/                        # Mongoose schemas (one file per collection)
│   │   ├── User.js
│   │   ├── CycleLog.js
│   │   ├── SymptomLog.js
│   │   ├── Post.js
│   │   ├── Comment.js
│   │   ├── Reaction.js
│   │   ├── EducationalContent.js
│   │   └── Bookmark.js
│   │
│   ├── routes/                        # Express routers (one file per resource)
│   │   ├── index.js                   # Mounts all routers under /api/v1
│   │   ├── auth.routes.js             # /api/v1/auth
│   │   ├── user.routes.js             # /api/v1/users
│   │   ├── cycle.routes.js            # /api/v1/cycles
│   │   ├── symptom.routes.js          # /api/v1/symptoms
│   │   ├── post.routes.js             # /api/v1/posts
│   │   ├── comment.routes.js          # /api/v1/comments
│   │   ├── reaction.routes.js         # /api/v1/reactions
│   │   ├── content.routes.js          # /api/v1/content
│   │   └── bookmark.routes.js         # /api/v1/bookmarks
│   │
│   ├── controllers/                   # Request handlers (one file per resource)
│   │   ├── auth.controller.js         # register, login, handleGoogleCallback, logout
│   │   ├── user.controller.js         # getMe, updateProfile, updatePreferences
│   │   ├── cycle.controller.js        # startCycle, endCycle, getCycles, updateFlow
│   │   ├── symptom.controller.js      # createLog, updateLog, getLogs, getHistory
│   │   ├── post.controller.js         # createPost, getPosts, getPost, deletePost
│   │   ├── comment.controller.js      # createComment, getComments, deleteComment
│   │   ├── reaction.controller.js     # toggleReaction, getReactions
│   │   ├── content.controller.js      # getContent, getArticle, voteHelpful
│   │   └── bookmark.controller.js     # toggleBookmark, getBookmarks
│   │
│   ├── services/                      # Business logic (pure functions, no req/res)
│   │   ├── auth.service.js            # generateToken, verifyToken, hashPassword, comparePassword
│   │   ├── cycle.service.js           # calculateCycleLength, predictNextPeriod, getPhases
│   │   ├── symptom.service.js         # buildSymptomSummary, getMoodFrequency
│   │   ├── post.service.js            # buildPostQuery, sanitisePostBody
│   │   └── content.service.js         # getRelatedContent, calculateReadTime
│   │
│   ├── middleware/                    # Express middleware functions
│   │   ├── authenticate.js            # Verifies JWT — attaches req.user on success
│   │   ├── validate.js                # Runs express-validator checks, returns 400 on failure
│   │   ├── rateLimiter.js             # Per-route rate limit configurations
│   │   └── errorHandler.js            # Global error handler — last middleware in chain
│   │
│   ├── validators/                    # Input validation rule sets (one per resource)
│   │   ├── auth.validators.js
│   │   ├── user.validators.js
│   │   ├── cycle.validators.js
│   │   ├── symptom.validators.js
│   │   ├── post.validators.js
│   │   ├── comment.validators.js
│   │   └── content.validators.js
│   │
│   ├── utils/                         # Pure helper functions
│   │   ├── ApiError.js                # Custom error class with statusCode + message
│   │   ├── ApiResponse.js             # Standardised success response wrapper
│   │   ├── asyncHandler.js            # Wraps async controllers to catch thrown errors
│   │   ├── dateHelpers.js             # Date arithmetic for cycle calculations
│   │   └── logger.js                  # Winston logger instance
│   │
│   └── app.js                         # Express app setup — middleware, routes, error handler
│
├── .env                               # Local secrets (gitignored)
├── .env.example                       # Template committed to repo
├── .gitignore
├── package.json
└── server.js                          # Entry point — connects DB, starts server
```

#### Purpose of Each Backend Folder

| Folder | Purpose | What does NOT belong here |
|--------|---------|--------------------------|
| `config/` | Initialise external connections and configure third-party SDKs | Business logic, route handlers |
| `models/` | Define MongoDB document shape, indexes, and Mongoose hooks | Any logic beyond schema definition and static model methods |
| `routes/` | Map HTTP verbs + paths to controller functions, apply middleware | Business logic, DB queries |
| `controllers/` | Receive `req`, call services, send `res` — nothing more | Direct DB calls, complex logic |
| `services/` | Pure business logic — calculations, data transformation, prediction | HTTP concerns (`req`, `res`), DB calls |
| `middleware/` | Cross-cutting concerns that run before or after route handlers | Business logic, model definitions |
| `validators/` | Declarative input validation rules using express-validator | Controller logic, DB interaction |
| `utils/` | Stateless helper functions used across multiple layers | Feature-specific logic |

---

### 3.3 Frontend — `client/`

```
client/
│
├── public/
│   ├── favicon.ico
│   ├── logo.svg
│   └── og-image.png                   # Open Graph image for social sharing
│
├── src/
│   │
│   ├── main.jsx                        # React entry point — mounts App to DOM
│   ├── App.jsx                         # Root component — sets up router and providers
│   │
│   ├── assets/                         # Static assets imported in components
│   │   ├── images/
│   │   │   └── hero-illustration.png
│   │   └── fonts/                      # Self-hosted fonts if needed
│   │
│   ├── styles/                         # Global styles
│   │   ├── index.css                   # Tailwind base + global resets
│   │   └── variables.css               # CSS custom properties (L8 palette tokens)
│   │
│   ├── config/                         # Frontend configuration
│   │   ├── axios.js                    # Axios instance with baseURL + interceptors
│   │   ├── queryClient.js              # TanStack Query client configuration
│   │   └── constants.js               # Enums, magic strings, route paths
│   │
│   ├── routes/                         # Route definitions and guards
│   │   ├── index.jsx                   # All route declarations in one place
│   │   ├── ProtectedRoute.jsx          # Redirects to /login if unauthenticated
│   │   └── PublicOnlyRoute.jsx         # Redirects to /dashboard if already authed
│   │
│   ├── layouts/                        # Page shell components (nav + outlet)
│   │   ├── AppLayout.jsx               # Main app shell — navbar + sidebar + content
│   │   └── AuthLayout.jsx              # Centered layout for login/onboarding pages
│   │
│   ├── pages/                          # One folder per route — page-level components
│   │   ├── Landing/
│   │   │   └── LandingPage.jsx         # Public hero page (already built)
│   │   │
│   │   ├── Auth/
│   │   │   ├── LoginPage.jsx           # Email/password and Google sign-in
│   │   │   ├── RegisterPage.jsx        # Email/password registration
│   │   │   └── OAuthCallbackPage.jsx   # Restores session through /auth/me
│   │   │
│   │   ├── Onboarding/
│   │   │   └── OnboardingPage.jsx      # Multi-step onboarding form
│   │   │
│   │   ├── Dashboard/
│   │   │   └── DashboardPage.jsx       # Cycle summary card + quick actions
│   │   │
│   │   ├── Cycle/
│   │   │   ├── CyclePage.jsx           # Calendar view + cycle history
│   │   │   └── CycleDetailPage.jsx     # Single cycle detail (flow by day)
│   │   │
│   │   ├── Symptoms/
│   │   │   ├── SymptomLogPage.jsx      # Today's symptom log form
│   │   │   └── SymptomHistoryPage.jsx  # Past logs timeline + filter
│   │   │
│   │   ├── Community/
│   │   │   ├── CommunityPage.jsx       # Post feed with filters
│   │   │   ├── PostDetailPage.jsx      # Single post + comments
│   │   │   └── CreatePostPage.jsx      # New post form
│   │   │
│   │   ├── Education/
│   │   │   ├── EducationPage.jsx       # Content feed with filters + search
│   │   │   └── ArticlePage.jsx         # Single article detail
│   │   │
│   │   ├── Profile/
│   │   │   ├── ProfilePage.jsx         # View + edit profile
│   │   │   ├── PreferencesPage.jsx     # Notification + privacy settings
│   │   │   └── BookmarksPage.jsx       # Saved articles
│   │   │
│   │   └── Error/
│   │       ├── NotFoundPage.jsx        # 404
│   │       └── UnauthorisedPage.jsx    # 403
│   │
│   ├── features/                       # Feature-level components, hooks, and API calls
│   │   │                               # Organised by domain — mirrors backend resources
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   │   └── GoogleSignInButton.jsx
│   │   │   ├── hooks/
│   │   │   │   └── useAuth.js          # Auth state, login, logout actions
│   │   │   └── api/
│   │   │       └── auth.api.js         # register, login, csrfToken, session, logout API calls
│   │   │
│   │   ├── user/
│   │   │   ├── components/
│   │   │   │   ├── ProfileForm.jsx
│   │   │   │   ├── AvatarDisplay.jsx
│   │   │   │   └── PrivacySettings.jsx
│   │   │   ├── hooks/
│   │   │   │   └── useUser.js
│   │   │   └── api/
│   │   │       └── user.api.js
│   │   │
│   │   ├── cycle/
│   │   │   ├── components/
│   │   │   │   ├── CycleSummaryCard.jsx      # Dashboard widget
│   │   │   │   ├── CycleCalendar.jsx          # Monthly calendar with phases
│   │   │   │   ├── FlowIntensityPicker.jsx    # Spotting → Very Heavy selector
│   │   │   │   ├── PhaseChip.jsx              # "Luteal Phase" label chip
│   │   │   │   └── PredictionBadge.jsx        # "Period in 5 days" badge
│   │   │   ├── hooks/
│   │   │   │   ├── useCycle.js                # Active cycle queries
│   │   │   │   └── useCyclePrediction.js      # Derived prediction data
│   │   │   └── api/
│   │   │       └── cycle.api.js
│   │   │
│   │   ├── symptoms/
│   │   │   ├── components/
│   │   │   │   ├── SymptomForm.jsx            # Full daily log form
│   │   │   │   ├── MoodSelector.jsx           # Mood emoji picker
│   │   │   │   ├── SeveritySlider.jsx         # 0–5 scale for cramps/fatigue
│   │   │   │   ├── SymptomCard.jsx            # Past log summary card
│   │   │   │   └── LifestyleSection.jsx       # Sleep, water, exercise fields
│   │   │   ├── hooks/
│   │   │   │   └── useSymptoms.js
│   │   │   └── api/
│   │   │       └── symptom.api.js
│   │   │
│   │   ├── community/
│   │   │   ├── components/
│   │   │   │   ├── PostCard.jsx               # Feed card — title, category, stats
│   │   │   │   ├── PostForm.jsx               # Create/edit post form
│   │   │   │   ├── CommentList.jsx            # Flat list of comments (single-level)
│   │   │   │   ├── CommentForm.jsx            # New comment input
│   │   │   │   ├── ReactionBar.jsx            # 5-emoji reaction row
│   │   │   │   ├── CategoryFilter.jsx         # Tab filter bar
│   │   │   │   └── AnonymousToggle.jsx        # Post anonymously switch
│   │   │   ├── hooks/
│   │   │   │   ├── usePosts.js
│   │   │   │   ├── useComments.js
│   │   │   │   └── useReactions.js
│   │   │   └── api/
│   │   │       ├── post.api.js
│   │   │       ├── comment.api.js
│   │   │       └── reaction.api.js
│   │   │
│   │   └── education/
│   │       ├── components/
│   │       │   ├── ContentCard.jsx            # Article card with thumbnail + meta
│   │       │   ├── ArticleRenderer.jsx        # Markdown → HTML renderer
│   │       │   ├── HelpfulVote.jsx            # "Was this helpful?" widget
│   │       │   ├── BookmarkButton.jsx         # Toggle bookmark on article
│   │       │   ├── RelatedArticles.jsx        # 3 related content cards
│   │       │   └── ContentFilters.jsx         # Type + category filter bar
│   │       ├── hooks/
│   │       │   ├── useContent.js
│   │       │   └── useBookmarks.js
│   │       └── api/
│   │           ├── content.api.js
│   │           └── bookmark.api.js
│   │
│   ├── components/                     # Shared UI components — used across features
│   │   ├── ui/                         # Base-level design system components
│   │   │   ├── Button.jsx
│   │   │   ├── Input.jsx
│   │   │   ├── Textarea.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── Drawer.jsx
│   │   │   ├── Badge.jsx
│   │   │   ├── Avatar.jsx
│   │   │   ├── Skeleton.jsx            # Loading placeholder
│   │   │   ├── Spinner.jsx
│   │   │   ├── Toast.jsx               # Notification toast
│   │   │   ├── Tooltip.jsx
│   │   │   └── Divider.jsx
│   │   │
│   │   ├── layout/                     # Structural layout components
│   │   │   ├── Navbar.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── PageHeader.jsx
│   │   │   ├── PageContainer.jsx       # Max-width wrapper with padding
│   │   │   └── EmptyState.jsx          # Zero-data placeholder with CTA
│   │   │
│   │   └── feedback/                   # User feedback components
│   │       ├── ErrorBoundary.jsx       # Catches render errors gracefully
│   │       ├── ErrorMessage.jsx        # Inline API error display
│   │       ├── OfflineBanner.jsx       # Shows when network is lost
│   │       └── ConfirmDialog.jsx       # "Are you sure?" modal
│   │
│   ├── store/                          # Zustand global state stores
│   │   ├── authStore.js                # user, isAuthenticated, setUser, clearUser
│   │   ├── uiStore.js                  # sidebar open, active modal, toast queue
│   │   └── cycleStore.js              # activeCycle, todayPhase, daysUntilPeriod
│   │
│   ├── hooks/                          # Shared custom hooks
│   │   ├── useDebounce.js              # Debounce input for search
│   │   ├── useLocalStorage.js          # Non-auth preferences only; never store auth tokens
│   │   ├── useMediaQuery.js            # Responsive breakpoint detection
│   │   ├── useOnClickOutside.js        # Close dropdowns on outside click
│   │   └── useInfiniteScroll.js        # Intersection Observer for feed pagination
│   │
│   └── utils/                          # Pure frontend helpers
│       ├── formatDate.js               # "July 4, 2026", "3 days ago" formatters
│       ├── cn.js                       # Tailwind class merging utility (clsx + twMerge)
│       ├── cycleCalculations.js        # Predict next period, calculate phase from date
│       └── validators.js               # Zod schemas for form validation
│
├── index.html                          # Vite HTML entry point
├── vite.config.js                      # Vite configuration
├── tailwind.config.js                  # Tailwind theme extension (L8 palette)
├── postcss.config.js
├── .eslintrc.js
├── .prettierrc
├── .env                                # Local env vars (gitignored)
├── .env.example
└── package.json
```

#### Purpose of Each Frontend Folder

| Folder | Purpose | Rule |
|--------|---------|------|
| `pages/` | Route-level components — one per URL | No direct API calls here — delegate to feature hooks |
| `features/` | Everything related to one domain — components, hooks, API | Each feature folder is self-contained |
| `features/*/components/` | UI components that only make sense in this feature | Do not import across feature boundaries |
| `features/*/hooks/` | TanStack Query hooks that own server state for this feature | Used by both feature components and pages |
| `features/*/api/` | Axios calls — one function per endpoint | No logic here — just HTTP calls and response shaping |
| `components/ui/` | Primitive design system components | No business logic — purely presentational |
| `components/layout/` | Page structure components | No feature-specific logic |
| `store/` | Zustand stores for client-only global state | Only store UI state and auth — not server data |
| `hooks/` | Reusable hooks with no feature-specific knowledge | Must be usable by any feature |
| `utils/` | Pure functions — no side effects, no React | Synchronous helpers only |
| `config/` | Initialise libraries once — Axios, QueryClient | Not imported in components directly where possible |
| `routes/` | Route config and route guards | No UI rendering beyond redirect logic |
| `layouts/` | Shell components — navbar, sidebar, content area | No feature-specific state |

---

## 4. Backend Architecture

### 4.1 Request Lifecycle

Every API request travels through the same layers in the same order. Understanding this chain is critical before writing any code.

```
Incoming HTTP Request
        │
        ▼
┌──────────────────┐
│   Express App    │  ← Helmet, CORS, Morgan, JSON body parser
│   (app.js)       │    Applied to ALL routes globally
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Rate Limiter    │  ← Per-route limits (e.g. 10 req/min on /auth)
│  Middleware      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Router          │  ← Matches path + HTTP method
│  (routes/)       │    Applies route-specific middleware
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  authenticate.js │  ← Verifies JWT from HttpOnly session cookie
│  (if protected)  │    Attaches req.user on success
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  validate.js     │  ← Runs express-validator checks
│                  │    Returns 400 immediately if validation fails
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Controller      │  ← Extracts data from req
│  (controllers/)  │    Calls service(s)
│                  │    Sends response via ApiResponse
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Service         │  ← Business logic, calculations, data transforms
│  (services/)     │    Calls Mongoose models
│                  │    Throws ApiError on failure
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Mongoose Model  │  ← DB read/write
│  (models/)       │    Returns plain JS objects to service
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  MongoDB Atlas   │  ← Actual data storage
└──────────────────┘

On any thrown error:
        │
        ▼
┌──────────────────┐
│  errorHandler.js │  ← Catches all errors
│  (last in chain) │    Maps ApiError → { success: false, message }
│                  │    Logs with Winston in production
└──────────────────┘
```

---

### 4.2 Layer Responsibilities

| Layer | Receives | Does | Returns |
|-------|---------|------|---------|
| **Route** | HTTP request | Applies middleware, delegates to controller | — |
| **Middleware** | req, res, next | Validates, authenticates, rate-limits | Calls next() or sends error |
| **Controller** | req, res | Extracts input, calls service, formats response | HTTP response |
| **Service** | Plain data (not req/res) | Business logic, DB calls via model | Data or throws ApiError |
| **Model** | Mongoose query | DB operation | Mongoose document / plain object |

**The critical rule:** Controllers never touch the database directly. Services never touch `req` or `res`. This separation makes services fully testable in isolation.

---

### 4.3 Middleware Chain

#### Global Middleware (applied to all routes in `app.js`)

| Middleware | Purpose |
|-----------|---------|
| `helmet()` | Sets secure HTTP headers (XSS, clickjacking protection) |
| `cors()` | Allows requests from the React client origin only |
| `express.json()` | Parses JSON request bodies |
| `express.urlencoded()` | Parses URL-encoded bodies (form data) |
| `morgan('dev')` | Request logging in development |
| `winston` logger | Structured logging in production |

#### Route-Level Middleware (applied selectively in route files)

| Middleware | Applied To |
|-----------|-----------|
| `authenticate` | All private routes — every route except `/auth` and public content |
| `rateLimiter.auth` | `/api/v1/auth/*` — 10 requests per minute |
| `rateLimiter.api` | All other routes — 100 requests per minute per user |
| `validate(rules)` | Any route with a request body or query params |

> **V2:** `authorise('admin')` middleware and `uploadMiddleware` (Multer + Cloudinary) will be added when admin panel and image uploads are introduced.

---

### 4.4 Authentication Flow

V1 supports email/password and Google OAuth. Both establish the same stateless JWT session in the HttpOnly `adira_session` cookie and use the same `authenticate` middleware. The JWT is never returned in JSON or exposed to frontend JavaScript. No refresh-token rotation is implemented.

#### Flow A — Email / Password

```
POST /api/v1/auth/register → { name, email, password }
        │
        ▼
auth.validators.js validates input
        │
        ▼
auth.service: check email not already taken
        │
        ▼
auth.service: bcrypt.hash(password, 12)
        │
        ▼
Create users document { authProvider: "local", password: hash }
        │
        ▼
auth.service: generateToken({ userId, email, role })
        │
        ▼
JWT set only in an HttpOnly session cookie; response returns the safe user object

--- subsequent login ---

POST /api/v1/auth/login → { email, password }
        │
        ▼
Find user by email
        │
   NOT FOUND ──► 401 (generic — never reveal if email exists)
        │
   FOUND, authProvider === "google" ──► 401 (redirect to Google Sign-In)
        │
        ▼
bcrypt.compare(password, user.password)
        │
   MISMATCH ──► 401 (generic)
        │
        ▼
generateToken → JWT set in HttpOnly session cookie
```

#### Flow B — Google OAuth 2.0

1. The browser navigates to `GET /api/v1/auth/google`.
2. The backend creates one-time OAuth state in a short-lived HttpOnly cookie and redirects to Google.
3. Google returns to the configured backend callback. The backend checks state and requires Google-reported verified email before linking an existing account.
4. The backend sets `adira_session` and redirects to `${CLIENT_ORIGIN}/auth/callback`. OAuth failure redirects to `${CLIENT_ORIGIN}/login?error=google_auth_failed`; incomplete Google OAuth configuration returns 503 from the backend.
5. The frontend callback page calls `/api/v1/auth/me` with credentials enabled, fetches a session-bound CSRF token, then routes based on onboarding state.

#### Flow C — Session and CSRF

- Browser API requests use credentials; the browser sends the HttpOnly session cookie automatically.
- `/api/v1/auth/me` restores the user. A missing/invalid/expired session returns 401.
- `GET /api/v1/auth/csrf-token` provides a pre-auth token for register/login, or a token bound to the current session cookie when present.
- Every state-changing API request requires the matching `X-CSRF-Token` header and `adira_csrf` cookie. CSRF failures return 403.
- Logout clears the session and CSRF cookies. A copied stateless JWT remains valid until expiry; logout is not immediate server-side revocation.

### 4.5 Error Handling Strategy

#### ApiError Class (`utils/ApiError.js`)

A custom error class thrown from services. Contains a `statusCode` and a `message`. The global error handler catches all thrown ApiErrors and maps them to JSON responses.

#### Standard Error Response Shape

```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": []
}
```

#### Standard Success Response Shape

```json
{
  "success": true,
  "message": "Optional success message",
  "data": {}
}
```

#### HTTP Status Code Conventions

| Code | When Used |
|------|----------|
| `200` | Successful GET, PUT, PATCH |
| `201` | Successful POST (resource created) |
| `400` | Validation failure — bad input |
| `401` | Not authenticated — missing or invalid token |
| `403` | Authenticated but not authorised — wrong role |
| `404` | Resource not found |
| `409` | Conflict — duplicate (e.g. username taken) |
| `429` | Rate limit exceeded |
| `500` | Unhandled server error |

---

## 5. Frontend Architecture

### 5.1 Component Hierarchy

```
App.jsx
├── QueryClientProvider         ← TanStack Query context
│   └── Router
│       ├── PublicOnlyRoute
│       │   ├── AuthLayout
│       │   │   ├── LandingPage
│       │   │   ├── LoginPage
│       │   │   └── OAuthCallbackPage
│       │   └── OnboardingPage
│       │
│       └── ProtectedRoute      ← Redirects to /login if not authed
│           ├── AppLayout       ← Navbar + Sidebar + <Outlet />
│           │   ├── DashboardPage
│           │   ├── CyclePage
│           │   ├── SymptomLogPage
│           │   ├── SymptomHistoryPage
│           │   ├── CommunityPage
│           │   ├── PostDetailPage
│           │   ├── CreatePostPage
│           │   ├── EducationPage
│           │   ├── ArticlePage
│           │   ├── ProfilePage
│           │   ├── PreferencesPage
│           │   └── BookmarksPage
```

---

### 5.2 State Management Strategy

Adira uses two separate state systems for two separate concerns. Mixing them is the most common frontend architecture mistake.

| State Type | Tool | Examples |
|-----------|------|---------|
| **Server state** — data that lives in the DB | TanStack Query | Cycle logs, posts, user profile, articles |
| **Client state** — UI state local to the browser | Zustand | Auth user object, sidebar open/closed, active modal, toast queue |

#### Rules

- **Never** copy server data into Zustand. TanStack Query is the source of truth for anything that came from the API.
- **Never** use TanStack Query for pure UI state (modal open, theme, sidebar).
- The `authStore` in Zustand holds only the decoded user object and `isAuthenticated`. The full profile is fetched via TanStack Query.

#### TanStack Query Key Conventions

| Resource | Query Key Pattern |
|---------|-----------------|
| Current user | `['user', 'me']` |
| All cycles for user | `['cycles']` |
| Single cycle | `['cycles', cycleId]` |
| Today's symptom log | `['symptoms', 'today']` |
| Symptom history | `['symptoms', 'history', { page, filter }]` |
| Community posts | `['posts', { category, sort, page }]` |
| Single post | `['posts', postId]` |
| Comments for post | `['comments', postId]` |
| Content feed | `['content', { type, category, page }]` |
| Single article | `['content', slug]` |
| User bookmarks | `['bookmarks']` |

---

### 5.3 Routing Structure

| Path | Component | Guard | Layout |
|------|-----------|-------|--------|
| `/` | `LandingPage` | Public only | `AuthLayout` |
| `/login` | `LoginPage` | Public only | `AuthLayout` |
| `/register` | `RegisterPage` | Public only | `AuthLayout` |
| `/auth/callback` | `OAuthCallbackPage` | Public | None |
| `/onboarding` | `OnboardingPage` | Protected | None |
| `/dashboard` | `DashboardPage` | Protected | `AppLayout` |
| `/cycle` | `CyclePage` | Protected | `AppLayout` |
| `/cycle/:id` | `CycleDetailPage` | Protected | `AppLayout` |
| `/symptoms` | `SymptomLogPage` | Protected | `AppLayout` |
| `/symptoms/history` | `SymptomHistoryPage` | Protected | `AppLayout` |
| `/community` | `CommunityPage` | Protected | `AppLayout` |
| `/community/new` | `CreatePostPage` | Protected | `AppLayout` |
| `/community/:postId` | `PostDetailPage` | Protected | `AppLayout` |
| `/learn` | `EducationPage` | Protected | `AppLayout` |
| `/learn/:slug` | `ArticlePage` | Protected | `AppLayout` |
| `/profile` | `ProfilePage` | Protected | `AppLayout` |
| `/profile/preferences` | `PreferencesPage` | Protected | `AppLayout` |
| `/profile/bookmarks` | `BookmarksPage` | Protected | `AppLayout` |
| `*` | `NotFoundPage` | Public | None |

---

### 5.4 Data Fetching Strategy

#### TanStack Query Patterns

| Pattern | When Used |
|---------|----------|
| `useQuery` | Read data — cycle logs, posts, articles |
| `useMutation` | Write data — create post, log symptoms, toggle reaction |
| `useInfiniteQuery` | Paginated feeds — community posts, content feed |
| Optimistic updates | Reactions, bookmarks, comment count — update UI before server confirms |
| `staleTime: 5 minutes` | User profile, educational content — doesn't change often |
| `staleTime: 0` | Community feed, today's symptom log — always fresh |

#### Axios Interceptors (`config/axios.js`)

Two interceptors are configured on the shared Axios instance:

**Request configuration:** Sends credentials with API requests. On state-changing requests, sends the in-memory CSRF token in `X-CSRF-Token`. Never reads or attaches the JWT from JavaScript.

**Response interceptor:** On receiving a `401`, clears user state in Zustand and redirects to `/login`. No silent refresh is implemented; the user signs in again with email/password or Google.

---

## 6. Communication Between Frontend and Backend

### API Base URL

| Environment | Base URL |
|-------------|---------|
| Development | `http://localhost:5000/api/v1` |
| Production | Set during deployment; production domains are not yet confirmed |

### Request / Response Conventions

| Convention | Detail |
|-----------|--------|
| All responses | Wrapped in `{ success, message, data }` |
| Dates | ISO 8601 strings in all API responses — `formatDate` util handles display |
| Pagination | `{ data: [], page, limit, totalPages, totalCount }` |
| Browser authentication | HttpOnly `adira_session` cookie on protected routes |
| CSRF | Signed short-lived token from `/auth/csrf-token` in `X-CSRF-Token` on state-changing requests |
| CORS | Explicit configured client origin, credentials enabled, CSRF header allowed |
| Anonymous posts | Backend strips `authorId` from response when `isAnonymous: true` |

---

## 7. Environment Configuration

### Backend `.env`

| Variable | Purpose |
|---------|---------|
| `PORT` | Express server port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGO_URI` | MongoDB Atlas connection string |
| `GOOGLE_CLIENT_ID` | Google OAuth app client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth app client secret |
| `GOOGLE_CALLBACK_URL` | Full URL for OAuth redirect |
| `JWT_SECRET` | Secret for signing JWTs |
| `JWT_EXPIRY` | e.g. `7d` |
| `CLIENT_ORIGIN` | Exact frontend origin allowed by CORS for the current environment; production origin is deferred until deployment |

### Frontend `.env`

| Variable | Purpose |
|---------|---------|
| `VITE_API_BASE_URL` | Backend API base URL |

Google sign-in starts by navigating to the backend OAuth route; no Google client secret or browser-side OAuth client ID is required by this backend redirect flow.

---

## 8. Development Order

Build in this exact sequence. Each step produces something working and testable before moving to the next.

### Phase 1 — Server Foundation

| Step | Task | Output |
|------|------|--------|
| 1.1 | Initialise `server/` with Express + Mongoose | Server starts, DB connects |
| 1.2 | Set up `app.js` with Helmet, CORS, body parser | All global middleware active |
| 1.3 | Build `utils/ApiError.js` + `utils/ApiResponse.js` | Consistent response shape ready |
| 1.4 | Build `utils/asyncHandler.js` | Async error catching ready |
| 1.5 | Build `middleware/errorHandler.js` | Global error handler active |
| 1.6 | Create `User` model | Schema in DB |
| 1.7 | Set up Passport Google OAuth in `config/passport.js` | OAuth flow works |
| 1.8 | Build `auth.routes.js` + `auth.controller.js` + `auth.service.js` | Cookie-based login, CSRF, OAuth redirect, logout working |
| 1.9 | Build `middleware/authenticate.js` | Protected routes work |

### Phase 2 — Client Foundation

| Step | Task | Output |
|------|------|--------|
| 2.1 | Initialise `client/` with Vite + React + Tailwind | Dev server runs |
| 2.2 | Configure `config/axios.js` with interceptors | All API calls go through shared instance |
| 2.3 | Configure `config/queryClient.js` | TanStack Query ready |
| 2.4 | Set up `routes/index.jsx` with all route shells | Navigation works |
| 2.5 | Build `layouts/AuthLayout.jsx` + `layouts/AppLayout.jsx` | Page shells render |
| 2.6 | Build `store/authStore.js` | Auth state management ready |
| 2.7 | Build `ProtectedRoute` + `PublicOnlyRoute` guards | Redirects work |
| 2.8 | Build `LoginPage` + `OAuthCallbackPage` | Full auth loop working end-to-end |
| 2.9 | Build `OnboardingPage` | New user onboarding complete |

### Phase 3 — Core Features

| Step | Task | Builds On |
|------|------|----------|
| 3.1 | `CycleLog` model + `cycle.routes/controller/service` | Phase 1 |
| 3.2 | Cycle calendar + summary card frontend | Phase 2 |
| 3.3 | `SymptomLog` model + `symptom.routes/controller/service` | 3.1 |
| 3.4 | Symptom form + history frontend | 3.3 |

### Phase 4 — Content

| Step | Task | Builds On |
|------|------|----------|
| 4.1 | `EducationalContent` model + content routes (admin-gated) | Phase 1 |
| 4.2 | Seed initial content via script | 4.1 |
| 4.3 | Content feed + article page frontend | Phase 2 |
| 4.4 | `Bookmark` model + bookmark routes | 4.1 |
| 4.5 | Bookmark toggle + saved page frontend | 4.3, 4.4 |

### Phase 5 — Community

| Step | Task | Builds On |
|------|------|----------|
| 5.1 | `Post` model + post routes | Phase 1 |
| 5.2 | Community feed + create post frontend | Phase 2 |
| 5.3 | `Comment` model + comment routes (single-level only) | 5.1 |
| 5.4 | Flat comment list frontend | 5.2, 5.3 |
| 5.5 | `Reaction` model + reaction routes | 5.1, 5.3 |
| 5.6 | Reaction bar with optimistic updates | 5.4, 5.5 |

### Phase 6 — Polish and Launch

| Step | Task |
|------|------|
| 6.1 | Profile page — edit, preferences, privacy settings |
| 6.2 | Rate limiting on all routes |
| 6.3 | Input sanitisation audit |
| 6.4 | Mobile responsiveness pass |
| 6.5 | Accessibility audit (WCAG 2.1 AA) |
| 6.6 | Error boundary + empty state components |
| 6.7 | Loading skeletons on all async views |
| 6.8 | Production deployment (Render + Vercel + Atlas) |

---

## 9. Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                          PRODUCTION — V1                         │
│                                                                  │
│   frontend domain TBD             API domain TBD                │
│   ┌─────────────────┐             ┌─────────────────────┐        │
│   │  React SPA      │  ─────────► │  Express API        │        │
│   │  Vite build     │  HTTPS/JSON │  Node.js 20         │        │
│   │  CDN-distributed│             │  Single dyno        │        │
│   └─────────────────┘             └──────────┬──────────┘        │
│                                              │                   │
│                                   ┌──────────▼──────────┐        │
│                                   │  MongoDB Atlas       │        │
│                                   │  Free M0 cluster     │        │
│                                   │  (upgrade on scale)  │        │
│                                   └─────────────────────┘        │
└─────────────────────────────────────────────────────────────────┘

  V2 additions: Cloudinary (images) · Sentry (error monitoring)
```

| Service | Platform | Reason |
|---------|---------|--------|
| Frontend | Vercel | Zero-config Vite deployment, global CDN, free tier |
| Backend | Render | Simple Node.js hosting, auto-deploys from GitHub, free tier |
| Database | MongoDB Atlas | Managed, free M0 tier for MVP, upgradeable |
| Images | V2 — Cloudinary | Not needed until image uploads are implemented |
| Monitoring | V2 — Sentry | Add after launch when there are real users to monitor |

---

## 10. Architectural Decisions

| Decision | Alternative Considered | Why This Choice |
|----------|----------------------|-----------------|
| **REST over GraphQL** | GraphQL | Simpler to build, easier to secure, sufficient for Adira's query patterns |
| **Dual auth — Email/Password + Google OAuth** | Google OAuth only | Broader user reach — not all users have or want to use Google. Both methods set the same HttpOnly session cookie so the rest of the app uses one authentication contract |
| **Stateless JWT in HttpOnly cookie for MVP** | Server sessions or token rotation | Keeps the backend stateless and prevents JavaScript access. CSRF tokens are signed and session-bound after authentication; logout clears the cookie but does not revoke copied tokens before expiry |
| **bcrypt rounds: 12** | rounds: 10 (default) | Slightly stronger hash — negligible performance cost at this scale |
| **Zustand over Redux** | Redux Toolkit | Zero boilerplate, same power for this scale, 1.5kb vs 47kb |
| **TanStack Query for server state** | useState + useEffect | Caching, deduplication, background refetch, optimistic updates out of the box |
| **Feature-based frontend structure** | Type-based (components/, hooks/, api/) | Features stay self-contained — easier to delete, move, or hand off |
| **Separate client and server folders** | Monorepo with shared packages | Simpler to reason about — they are independent deployable units |
| **Cloudinary deferred to V2** | Include from day one | No image uploads in V1 — adding Cloudinary now adds config overhead with zero feature benefit |
| **Hard delete in V1** | Soft delete | No moderation panel in V1 — soft delete adds `isDeleted` filter complexity to every query for no current gain. Add in V2 with moderation |
| **Axios over fetch** | Native fetch | Response interceptors for silent JWT refresh are not possible with fetch |
| **react-hook-form over Formik** | Formik | Better performance (uncontrolled inputs), smaller bundle, Zod integration |
| **date-fns over moment.js** | Moment.js | Tree-shakeable, immutable, actively maintained — moment is legacy |

---

*Adira ARCHITECTURE.md — v1.1 | Engineering reference for the Adira MERN stack — MVP simplified*
