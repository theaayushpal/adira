# Adira — Backend Project Structure

> Source of truth for the backend folder structure throughout development.
> Last updated: July 2026 — Phase 1 complete. Dual auth (Email/Password + Google OAuth) confirmed for Phase 2.

---

## Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Created — Phase 1 |
| 📋 P2 | Pending — Phase 2 (Auth & Users) |
| 📋 P3 | Pending — Phase 3 (Core Product) |
| 📋 P4 | Pending — Phase 4 (Content) |
| 📋 P5 | Pending — Phase 5 (Community) |

---

## Folder Tree

```
adira/
└── server/
    │
    ├── .env.example                         ✅
    ├── .gitignore                           ✅
    ├── package.json                         ✅
    ├── server.js                            ✅
    │
    └── src/
        │
        ├── app.js                           ✅
        │
        ├── config/
        │   ├── constants.js                 ✅
        │   ├── db.js                        ✅
        │   └── passport.js                  📋 P2
        │
        ├── models/
        │   ├── User.js                      📋 P2
        │   ├── CycleLog.js                  📋 P3
        │   ├── SymptomLog.js                📋 P3
        │   ├── EducationalContent.js        📋 P4
        │   ├── Bookmark.js                  📋 P4
        │   ├── Post.js                      📋 P5
        │   ├── Comment.js                   📋 P5
        │   └── Reaction.js                  📋 P5
        │
        ├── routes/
        │   ├── index.js                     ✅
        │   ├── auth.routes.js               📋 P2
        │   ├── user.routes.js               📋 P2
        │   ├── cycle.routes.js              📋 P3
        │   ├── symptom.routes.js            📋 P3
        │   ├── content.routes.js            📋 P4
        │   ├── bookmark.routes.js           📋 P4
        │   ├── post.routes.js               📋 P5
        │   ├── comment.routes.js            📋 P5
        │   └── reaction.routes.js           📋 P5
        │
        ├── controllers/
        │   ├── auth.controller.js           📋 P2
        │   ├── user.controller.js           📋 P2
        │   ├── cycle.controller.js          📋 P3
        │   ├── symptom.controller.js        📋 P3
        │   ├── content.controller.js        📋 P4
        │   ├── bookmark.controller.js       📋 P4
        │   ├── post.controller.js           📋 P5
        │   ├── comment.controller.js        📋 P5
        │   └── reaction.controller.js       📋 P5
        │
        ├── services/
        │   ├── auth.service.js              📋 P2
        │   ├── user.service.js              📋 P2
        │   ├── cycle.service.js             📋 P3
        │   ├── symptom.service.js           📋 P3
        │   ├── content.service.js           📋 P4
        │   ├── post.service.js              📋 P5
        │   └── reaction.service.js          📋 P5
        │
        ├── middleware/
        │   ├── errorHandler.js              ✅
        │   ├── rateLimiter.js               ✅
        │   ├── validate.js                  ✅
        │   └── authenticate.js              📋 P2
        │
        ├── validators/
        │   ├── auth.validators.js           📋 P2
        │   ├── user.validators.js           📋 P2
        │   ├── cycle.validators.js          📋 P3
        │   ├── symptom.validators.js        📋 P3
        │   ├── content.validators.js        📋 P4
        │   ├── post.validators.js           📋 P5
        │   └── comment.validators.js        📋 P5
        │
        └── utils/
            ├── ApiError.js                  ✅
            ├── ApiResponse.js               ✅
            ├── asyncHandler.js              ✅
            ├── dateHelpers.js               ✅
            └── logger.js                    ✅
```

---

## File Purpose Reference

### Root

| File | Purpose |
|------|---------|
| `server.js` | Entry point — loads env, validates vars, connects DB, starts server |
| `package.json` | Dependencies and npm scripts |
| `.env.example` | Template for all required environment variables |
| `.gitignore` | Excludes `node_modules/`, `.env`, logs |

### `src/`

| File | Purpose |
|------|---------|
| `app.js` | Express app — registers all global middleware and mounts the router |

### `src/config/`

| File | Purpose |
|------|---------|
| `constants.js` | Single source of truth for all enums, limits, and magic strings |
| `db.js` | MongoDB Atlas connection via Mongoose — handles connect, disconnect, graceful shutdown |
| `passport.js` | Google OAuth 2.0 strategy — find or create user on callback |

### `src/models/`

| File | Collection | Phase |
|------|-----------|-------|
| `User.js` | `users` | P2 |
| `CycleLog.js` | `cycle_logs` | P3 |
| `SymptomLog.js` | `symptom_logs` | P3 |
| `EducationalContent.js` | `educational_content` | P4 |
| `Bookmark.js` | `bookmarks` | P4 |
| `Post.js` | `posts` | P5 |
| `Comment.js` | `comments` | P5 |
| `Reaction.js` | `reactions` | P5 |

### `src/routes/`

| File | Mounted At | Phase |
|------|-----------|-------|
| `index.js` | `/api/v1` | P1 ✅ |
| `auth.routes.js` | `/api/v1/auth` | P2 |
| `user.routes.js` | `/api/v1/users` | P2 |
| `cycle.routes.js` | `/api/v1/cycles` | P3 |
| `symptom.routes.js` | `/api/v1/symptoms` | P3 |
| `content.routes.js` | `/api/v1/content` | P4 |
| `bookmark.routes.js` | `/api/v1/bookmarks` | P4 |
| `post.routes.js` | `/api/v1/posts` | P5 |
| `comment.routes.js` | `/api/v1/comments` | P5 |
| `reaction.routes.js` | `/api/v1/reactions` | P5 |

### `src/controllers/`

| File | Handles | Phase |
|------|---------|-------|
| `auth.controller.js` | `register`, `login`, `handleGoogleCallback`, `logout` | P2 |
| `user.controller.js` | `getMe`, `updateProfile`, `updatePreferences`, `updatePrivacy`, `completeOnboarding` | P2 |
| `cycle.controller.js` | `startCycle`, `endCycle`, `getCycles`, `getActiveCycle`, `getCycle`, `getPredictions`, `logFlow` | P3 |
| `symptom.controller.js` | `createLog`, `updateLog`, `getTodayLog`, `getHistory` | P3 |
| `content.controller.js` | `getContent`, `getArticle`, `voteHelpful` | P4 |
| `bookmark.controller.js` | `getBookmarks`, `addBookmark`, `removeBookmark` | P4 |
| `post.controller.js` | `createPost`, `getPosts`, `getPost`, `deletePost` | P5 |
| `comment.controller.js` | `getComments`, `addComment`, `deleteComment` | P5 |
| `reaction.controller.js` | `toggleReaction`, `getReactions` | P5 |

### `src/services/`

| File | Business Logic | Phase |
|------|---------------|-------|
| `auth.service.js` | `generateToken`, `verifyToken`, `hashPassword`, `comparePassword` | P2 |
| `user.service.js` | `findOrCreateUser`, `updateUser` | P2 |
| `cycle.service.js` | `calculateCycleLength`, `predictNextPeriod`, `calculatePhases` | P3 |
| `symptom.service.js` | `buildSymptomSummary`, `getMoodFrequency` | P3 |
| `content.service.js` | `getRelatedContent`, `calculateReadTime` | P4 |
| `post.service.js` | `buildPostQuery`, `sanitisePostBody` | P5 |
| `reaction.service.js` | `toggleLike`, `getLikeCount` | P5 |

### `src/middleware/`

| File | Purpose | Phase |
|------|---------|-------|
| `errorHandler.js` | Global error handler — last middleware in chain | P1 ✅ |
| `rateLimiter.js` | `authLimiter` (10/min) + `apiLimiter` (100/min) | P1 ✅ |
| `validate.js` | Runs express-validator checks, returns 400 on failure | P1 ✅ |
| `authenticate.js` | Verifies JWT, attaches `req.user` — protects private routes | P2 |

### `src/validators/`

| File | Used By | Phase |
|------|---------|-------|
| `auth.validators.js` | `auth.routes.js` — register, login, Google callback rules | P2 |
| `user.validators.js` | `user.routes.js` | P2 |
| `cycle.validators.js` | `cycle.routes.js` | P3 |
| `symptom.validators.js` | `symptom.routes.js` | P3 |
| `content.validators.js` | `content.routes.js` | P4 |
| `post.validators.js` | `post.routes.js` | P5 |
| `comment.validators.js` | `comment.routes.js` | P5 |

### `src/utils/`

| File | Purpose | Phase |
|------|---------|-------|
| `ApiError.js` | Custom error class with `statusCode` + `message` + `errors[]` | P1 ✅ |
| `ApiResponse.js` | Standardised `{ success, message, data }` response sender | P1 ✅ |
| `asyncHandler.js` | Wraps async controllers — forwards thrown errors to `next()` | P1 ✅ |
| `dateHelpers.js` | Pure date utilities for cycle calculations | P1 ✅ |
| `logger.js` | Winston logger — coloured dev output, JSON prod output | P1 ✅ |

---

## Terminal Command to Recreate Structure

Run from the `adira/` root to scaffold all folders at once:

```bash
mkdir -p server/src/{config,models,routes,controllers,services,middleware,validators,utils}
```

---

*Adira PROJECT_STRUCTURE.md — updated at the end of each phase*
