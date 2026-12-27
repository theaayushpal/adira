# Adira — Product Features Document

> Version 1.0 — Internal Product Specification
> Status: Pre-development | Last updated: July 2026

---

## Table of Contents

1. [Product Vision](#1-product-vision)
2. [Target Users](#2-target-users)
3. [Version 1 — MVP Features](#3-version-1--mvp-features)
   - [Module 1 — Authentication](#module-1--authentication)
   - [Module 2 — User Profile](#module-2--user-profile)
   - [Module 3 — Period Tracking](#module-3--period-tracking)
   - [Module 4 — Symptom Tracking](#module-4--symptom-tracking)
   - [Module 5 — Community Forum](#module-5--community-forum)
   - [Module 6 — Educational Hub](#module-6--educational-hub)
4. [Version 2 — Future Features](#4-version-2--future-features)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [Project Milestones](#6-project-milestones)

---

## 1. Product Vision

### What is Adira?

Adira is a women's wellness platform built to help individuals understand, track, and take control of their menstrual health — without judgment, without complexity, and without compromise on privacy.

Most period tracking apps today fall into one of two failure modes: they are either too clinical and cold, or they are gamified to the point of being patronising. Adira sits in the middle — warm, honest, and genuinely useful.

### The Problem Adira Solves

| Problem | How Adira Addresses It |
|---------|----------------------|
| Women feel uninformed about their own cycle | Educational Hub demystifies menstrual health with doctor-reviewed content |
| Existing apps sell user health data | All cycle and symptom data is private by design — never sold, never shared |
| Period symptoms are dismissed or underdocumented | Symptom tracking captures physical, emotional, and lifestyle data holistically |
| No safe space to discuss menstrual health openly | Community Forum with anonymity support creates a judgment-free space |
| Predictions feel inaccurate or generic | Cycle logging builds a personalised rhythm over time |

### Core Belief

> A woman who understands her cycle understands herself.
> Adira exists to make that understanding accessible to everyone.

---

## 2. Target Users

### Primary User Segments

| Segment | Age Range | Key Needs | Pain Points |
|---------|-----------|-----------|-------------|
| **Teenagers** | 13–18 | Basic period tracking, education, normalisation | Confusion, shame, lack of information |
| **College Students** | 18–24 | Cycle awareness, mood tracking, community | Irregular cycles, stress impact, no doctor access |
| **Working Professionals** | 24–35 | Reliable predictions, symptom patterns, privacy | Busy schedules, workplace impact, data privacy concerns |
| **Women with Conditions** | Any | PCOS, endometriosis, PMDD symptom logging | Dismissed by doctors, no pattern visibility |

### User Personas

#### Persona 1 — Priya, 17, High School Student
> First year tracking her period. Wants to understand why she feels exhausted before her cycle. Needs simple UI, no medical jargon, and a safe space to ask questions without embarrassment.

#### Persona 2 — Ananya, 22, College Student
> Irregular cycles due to exam stress. Wants to predict her period before important dates. Reads community posts to feel less alone. Uses anonymous posting.

#### Persona 3 — Riya, 29, Software Engineer
> Tracks PMS mood changes to plan important meetings. Values privacy above all. Wants pattern insights without reading walls of text.

---

## 3. Version 1 — MVP Features

> MVP scope: Build the smallest version of Adira that delivers real value and earns user trust.

---

### Module 1 — Authentication

**Purpose:** Establish a secure, flexible identity layer. Adira supports two authentication methods — Email/Password for users who prefer traditional signup, and Google OAuth 2.0 for frictionless one-click access. Both methods issue the same JWT and are fully interoperable.

---

#### Feature 1.1 — Email / Password Registration

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a new user, I want to create an account with my email and password so I can access Adira without needing a Google account. |
| **Priority** | P0 — Blocker for all other features |

**Functional Requirements:**

- [ ] Accept name, email, and password in the request body
- [ ] Validate email format and uniqueness before creating account
- [ ] Enforce password strength: min 8 characters, at least 1 uppercase, 1 number
- [ ] Hash password with bcrypt (rounds: 12) before saving to DB
- [ ] Create a new `users` document with `authProvider: "local"`
- [ ] Never store or return the plain-text password
- [ ] Issue a signed JWT on successful registration
- [ ] Set `profile.onboardingDone: false` for all new accounts

**Success Criteria:**

- [ ] Password is never stored or returned in plain text
- [ ] Duplicate email returns a clear `409` error
- [ ] JWT is issued immediately after registration — no separate login step required

---

#### Feature 1.2 — Email / Password Login

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a registered user, I want to sign in with my email and password to access my account. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Accept email and password in the request body
- [ ] Look up user by email — return generic `401` if not found (never reveal whether email exists)
- [ ] Use `bcrypt.compare()` to verify password against stored hash
- [ ] If user's `authProvider` is `google` (no password set) — return a specific error directing them to Google Sign-In
- [ ] Issue a signed JWT on successful login

**Success Criteria:**

- [ ] Wrong email and wrong password both return the same generic error message (security)
- [ ] Google-only users get a clear, helpful redirect message

---

#### Feature 1.3 — Google Sign-In

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a new or returning user, I want to sign in with my Google account so I don't have to manage a separate password. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Integrate Google OAuth 2.0 via Passport.js
- [ ] On callback, check if user exists by `googleId`
- [ ] If no match by `googleId` — check by email to support account merging (user previously registered with email/password using the same email)
- [ ] If email match found — link `googleId` to existing account
- [ ] If no match at all — create a new `users` document with `authProvider: "google"`
- [ ] Store minimal Google data only: name, email, avatar URL
- [ ] Issue a signed JWT on successful authentication

**Success Criteria:**

- [ ] User can sign in within 3 clicks
- [ ] Duplicate accounts are never created for the same email regardless of auth method
- [ ] Failed authentication returns a clear, user-friendly error

---

#### Feature 1.4 — Session Management

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a returning user, I want to stay signed in across sessions so I don't have to log in every time I open the app. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] JWT access token valid for 15 minutes
- [ ] Refresh token valid for 30 days, rotated on each use
- [ ] Silent refresh before access token expiry
- [ ] Sign out clears all tokens and invalidates the refresh token server-side
- [ ] Unauthorised requests return `401` with a clear error message

**Success Criteria:**

- [ ] User session persists across browser tabs and restarts
- [ ] Signing out on one device does not affect other devices
- [ ] Expired sessions redirect gracefully to login without data loss

---

#### Feature 1.5 — Onboarding Flow

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a new user, I want to set up my cycle details during onboarding so the app feels personalised from day one. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Collect: date of birth, average cycle length, average period length, last period start date
- [ ] All onboarding fields are optional — user can skip and edit later from profile
- [ ] Set `profile.onboardingDone = true` on completion or skip
- [ ] Set `profile.lastPeriodDate` from onboarding input to seed first cycle prediction
- [ ] Show a brief explainer of what Adira tracks (sets expectations)

**Success Criteria:**

- [ ] Onboarding completes in under 2 minutes
- [ ] Users who skip onboarding still land on a functional dashboard
- [ ] Onboarding data is immediately reflected in the dashboard cycle view

---

### Module 2 — User Profile

**Purpose:** Give users control over their personal data, cycle defaults, notification preferences, and privacy settings — all in one place.

---

#### Feature 2.1 — View and Edit Profile

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to view and update my profile details so the app always reflects my current situation. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Display: name, avatar, email (read-only from Google), username, date of birth
- [ ] Allow editing: username, average cycle length, average period length, date of birth
- [ ] Username must be unique — validate on blur with real-time feedback
- [ ] Avatar pulled from Google — no custom upload in v1
- [ ] Show `createdAt` as "Member since [Month Year]"

**Success Criteria:**

- [ ] Profile updates save within 1 second
- [ ] Duplicate username shows inline error before form submission
- [ ] Email is clearly marked as non-editable with an explanation

---

#### Feature 2.2 — Notification Preferences

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to choose when and how Adira reminds me about my cycle so I am never caught off guard. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Toggle: enable / disable all notifications
- [ ] Set: how many days before period to send a reminder (1, 2, 3, 5, 7 days)
- [ ] Preferences saved to `users.preferences` in real time
- [ ] In-app notification system only in v1 (push notifications in v2)

**Success Criteria:**

- [ ] Preference changes take effect immediately with no page reload
- [ ] Disabling notifications stops all reminder triggers

---

#### Feature 2.3 — Privacy Settings

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to control whether my identity is visible in the community so I can choose how public I am. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Toggle: show / hide profile in community (if hidden, username appears as "Anonymous Member")
- [ ] Toggle: set anonymous posting as default
- [ ] Clearly explain what each privacy setting does inline
- [ ] Privacy changes apply to future posts only — past posts are not retroactively changed

**Success Criteria:**

- [ ] Privacy settings are saved instantly
- [ ] Users with `showInCommunity: false` are untraceable in the community feed

---

### Module 3 — Period Tracking

**Purpose:** The core of Adira. Help users log their period, understand their cycle phases, and predict future periods with increasing accuracy over time.

---

#### Feature 3.1 — Log Period Start and End

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to log when my period starts and ends so the app can track my cycle accurately. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] "Period started today" quick-action on dashboard
- [ ] Allow backdating start date by up to 6 months
- [ ] "Period ended today" quick-action when period is active
- [ ] Creates a new `cycle_logs` document on start
- [ ] Updates `endDate` and calculates `periodLength` on end
- [ ] Calculates `cycleLength` by comparing with previous cycle's `startDate`
- [ ] Updates `users.profile.lastPeriodDate` on each new log

**Success Criteria:**

- [ ] Logging period start takes one tap from the dashboard
- [ ] Cycle length is correctly calculated and displayed after second cycle logged
- [ ] Backdated logs do not corrupt existing cycle data

---

#### Feature 3.2 — Daily Flow Intensity Tracking

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to log my flow intensity each day so I can spot patterns in my cycle over time. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Options: Spotting, Light, Medium, Heavy, Very Heavy
- [ ] Log flow for any day within an active period
- [ ] Editable — user can change today's intensity any time before midnight
- [ ] Stored in `cycle_logs.flow[]` array as `{ date, intensity }`

**Success Criteria:**

- [ ] Flow can be logged in under 10 seconds
- [ ] Previously logged flow days are visually distinct on the calendar

---

#### Feature 3.3 — Cycle Calendar View

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to see my past and predicted cycles on a calendar so I can plan ahead confidently. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Monthly calendar view showing: period days (logged), predicted period days, cycle phases
- [ ] Colour coding: menstrual phase, follicular, ovulation window, luteal
- [ ] Predicted days shown in a visually distinct style (dashed border, lighter fill)
- [ ] Tap any past day to see logged flow intensity and symptoms
- [ ] Predictions based on average of last 3 cycles (minimum 1 cycle to show predictions)

**Success Criteria:**

- [ ] Calendar loads within 500ms
- [ ] Predictions are clearly distinguished from confirmed logged days
- [ ] No prediction shown until at least one full cycle is logged

---

#### Feature 3.4 — Cycle Summary Card

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want a quick snapshot of where I am in my cycle today so I don't have to think about it. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Display on dashboard: current cycle day, current phase name, days until next period
- [ ] If period is active: show "Day X of your period"
- [ ] If no cycle logged yet: show onboarding prompt
- [ ] Phase descriptions: one-line plain-language explanation of current phase

**Success Criteria:**

- [ ] Dashboard loads the cycle card without a separate API call (bundled with auth)
- [ ] Phase description is written in plain language — no medical jargon

---

### Module 4 — Symptom Tracking

**Purpose:** Give users a holistic daily log of physical symptoms, emotional state, and lifestyle factors — building a personal health picture over time.

---

#### Feature 4.1 — Daily Symptom Log

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to log how I feel each day so I can understand how my cycle affects my body and mood. |
| **Priority** | P0 |

**Functional Requirements:**

- [ ] Log physical symptoms: cramps (0–5), bloating, headache, back pain, breast tenderness, nausea, fatigue (0–5), acne
- [ ] Log emotional state: mood (from predefined list), energy level (0–5), notes
- [ ] Log lifestyle: sleep hours, exercise (yes/no + type), water intake (glasses)
- [ ] Several logs a day, each with its own time — every log can be edited or deleted
- [ ] Quick-log from dashboard — no need to navigate deep into the app
- [ ] Auto-link to active `cycle_logs` document if period is ongoing

**Success Criteria:**

- [ ] Full daily log completable in under 60 seconds
- [ ] Partial logs are saved — user does not have to fill every field
- [ ] Users can edit today's log at any point during the day

---

#### Feature 4.2 — Custom Symptoms

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to add my own symptoms that aren't on the default list so my log reflects my actual experience. |
| **Priority** | P2 |

**Functional Requirements:**

- [ ] Free-text input for custom symptoms stored in `physical.customSymptoms[]`
- [ ] Autocomplete from user's own previously entered custom symptoms
- [ ] No system-wide custom symptom sharing in v1

**Success Criteria:**

- [ ] Custom symptoms appear in future log sessions as autocomplete suggestions
- [ ] Custom symptoms are included in symptom history view

---

#### Feature 4.3 — Symptom History View

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to see my symptom history over the past months so I can identify patterns in how I feel. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Timeline view: list of past log entries by date
- [ ] Filter by: symptom type, date range, cycle phase
- [ ] Basic summary: most frequent mood, average sleep, most common symptom this cycle
- [ ] No charts in v1 — text and icon-based summary only (charts in v2 with AI Insights)

**Success Criteria:**

- [ ] History loads last 90 days by default
- [ ] Filtering updates the view without a full page reload

---

### Module 5 — Community Forum

**Purpose:** Create a safe, moderated space where users can ask questions, share experiences, and feel less alone in their menstrual health journey — with full anonymity support.

---

#### Feature 5.1 — Browse Community Feed

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to browse posts from others in the community so I can find support and shared experiences. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Paginated feed of posts — 20 per page, infinite scroll
- [ ] Filter by category: Question, Story, Tip, Rant, Support
- [ ] Filter by tag
- [ ] Sort by: Latest, Most Reactions, Most Comments
- [ ] Anonymous posts show "Anonymous Member" — no avatar, no username
- [ ] Deleted posts show "This post has been removed" placeholder

**Success Criteria:**

- [ ] Feed loads first page within 800ms
- [ ] Filters apply without full page reload
- [ ] Anonymous and named posts are visually indistinguishable in style

---

#### Feature 5.2 — Create a Post

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to write a post in the community so I can share my experience or ask for support. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Fields: title, body (markdown supported), category (required), tags (optional)
- [ ] Toggle: post anonymously (defaults to user's privacy setting)
- [ ] Character limit: title 150 chars, body 5000 chars
- [ ] Draft saving: auto-save to localStorage every 30 seconds
- [ ] Image upload: max 1 image per post, max 2MB, JPEG/PNG only

**Success Criteria:**

- [ ] Post publishes within 1 second of submission
- [ ] Anonymous toggle is clearly visible before posting
- [ ] Draft is restored if user navigates away and returns

---

#### Feature 5.3 — Comments and Nested Replies

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to reply to posts and other comments so I can have real conversations in the community. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Top-level comments on any post
- [ ] One level of nested replies (reply to a comment — not reply to a reply)
- [ ] Anonymous commenting supported independently of post anonymity
- [ ] Comment character limit: 1000 chars
- [ ] Comment count on post updates in real time via optimistic UI

**Success Criteria:**

- [ ] Comment appears immediately after submission (optimistic update)
- [ ] Nested replies are visually indented and clearly grouped
- [ ] Comment count on post card is always accurate

---

#### Feature 5.4 — Reactions

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to react to posts and comments so I can show support without having to write a reply. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] 5 reaction types: Heart ❤️, Hug 🤗, Relate 💯, Strength 💪, Flower 🌸
- [ ] One reaction per user per post/comment — can change reaction type or remove
- [ ] Reaction count displayed per type on posts, total count on comments
- [ ] React anonymously — reactions are never attributed publicly

**Success Criteria:**

- [ ] Reaction registers within 300ms (optimistic update)
- [ ] Switching reaction type removes previous and adds new in one action
- [ ] "Has user reacted?" state is consistent across page reload

---

#### Feature 5.5 — Content Moderation

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to flag inappropriate posts so the community stays safe and respectful. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] "Report" option on every post and comment
- [ ] Report categories: Spam, Harassment, Misinformation, Inappropriate Content, Other
- [ ] Flagged content marked `isFlagged: true` — visible to moderators only
- [ ] Moderators can soft-delete posts and comments from a basic admin panel
- [ ] Banned users cannot create posts, comments, or reactions

**Success Criteria:**

- [ ] Reporting flow takes under 30 seconds
- [ ] Flagged content remains visible to moderators after soft-delete for review
- [ ] Banned users see a clear message explaining they cannot post

---

### Module 6 — Educational Hub

**Purpose:** Provide doctor-reviewed, accurate content about menstrual health — busting myths, explaining biology, and normalising conversations that are too often treated as taboo.

---

#### Feature 6.1 — Browse Content Feed

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to browse educational articles and myth-busting content so I can learn about my body without searching the internet. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Card-based feed: thumbnail, title, summary, read time, category tag
- [ ] Filter by type: Myth vs Reality, Article, FAQ, Tip
- [ ] Filter by category: Menstrual health, Ayurveda, History and culture, Wellness, Books and reading
- [ ] Search by keyword (title, summary and tag search — no full-text search in v1)
- [ ] "Trending" section: top 5 by view count this week

**Success Criteria:**

- [ ] Feed loads within 600ms
- [ ] Search returns results within 400ms
- [ ] Read time estimate is displayed on every card

---

#### Feature 6.2 — Content Detail Page

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to read a full article so I can understand a topic in depth. |
| **Priority** | P1 |

**Functional Requirements:**

- [ ] Full markdown rendered content with banner image
- [ ] "Was this helpful? Yes / No" vote at the bottom
- [ ] Related content: 3 articles with matching tags shown at the end
- [ ] View count incremented on page load (debounced — once per user per session)
- [ ] Share button: copies article link to clipboard

**Success Criteria:**

- [ ] Article renders correctly on all screen sizes
- [ ] "Helpful" vote registers without page reload
- [ ] Related articles are genuinely relevant (matching tags, not random)

---

#### Feature 6.3 — Bookmarks

| Attribute | Detail |
|-----------|--------|
| **User Story** | As a user, I want to bookmark articles I find useful so I can come back to them later without searching again. |
| **Priority** | P2 |

**Functional Requirements:**

- [ ] Bookmark icon on every article card and detail page
- [ ] Bookmarked articles listed in a dedicated "Saved" section in profile
- [ ] Remove bookmark from the saved list or from the article page
- [ ] Bookmark count on the article updates via `$inc`

**Success Criteria:**

- [ ] Bookmark toggle responds within 300ms
- [ ] Saved section always reflects current bookmark state after page reload

---

## 4. Version 2 — Future Features

> These features are acknowledged but not designed in v1. They are listed here to ensure v1 architecture decisions do not block their future implementation.

| Feature | Description | Depends On |
|---------|-------------|------------|
| **Password Reset** | Forgot password flow via email link — `POST /auth/forgot-password` + `POST /auth/reset-password` | Email service integration (SendGrid or similar) |
| **AI Insights** | Personalised cycle pattern analysis, mood correlation reports, anomaly detection | 3+ months of symptom + cycle data |
| **Group Challenges** | Community wellness challenges e.g. "Log symptoms for 7 days straight" | Community Forum + user_stats collection |
| **Leaderboards** | Streak rankings, logging consistency badges, weekly top contributors | Group Challenges + user_stats |
| **Push Notifications** | Period reminders, community reply alerts, challenge nudges | Notification infrastructure (FCM) |
| **Doctor Directory** | Find OB-GYNs and women's health specialists by city | Third-party directory API integration |
| **Symptom Charts** | Visual graphs of mood, sleep, cramp patterns over time | 60+ days of symptom data |
| **Wearable Integration** | Sync sleep and activity data from Fitbit, Apple Health, Google Fit | OAuth integrations with each platform |
| **Cycle Export** | Export period history as PDF for doctor appointments | PDF generation service |
| **Partner Mode** | Share selected cycle info with a trusted partner | User relationship model |
| **PCOS / Endometriosis Mode** | Specialist tracking mode with condition-specific symptom sets | Clinical review + condition tagging on user |

---

## 5. Non-Functional Requirements

### 5.1 Performance

| Requirement | Target |
|-------------|--------|
| Dashboard initial load | Under 2 seconds on a 4G connection |
| API response time (95th percentile) | Under 300ms |
| Calendar view render | Under 500ms |
| Community feed first paint | Under 800ms |
| Image uploads | Processed within 3 seconds |

### 5.2 Security

| Requirement | Implementation |
|-------------|---------------|
| Authentication | Google OAuth 2.0 only — no custom password storage |
| Token security | JWT via httpOnly cookies — not localStorage |
| Refresh token rotation | New refresh token issued on every use |
| API authorisation | Every protected route validates JWT middleware |
| Input sanitisation | All user inputs sanitised before database write |
| Rate limiting | Login: 10 req/min. API: 100 req/min per user |
| HTTPS | Enforced on all environments including staging |
| Anonymous data protection | `authorId` never returned in API response when `isAnonymous: true` |

### 5.3 Privacy

| Requirement | Detail |
|-------------|--------|
| Data ownership | Users can request full data export in v2 |
| Data minimisation | Only data needed for core features is collected |
| No third-party data selling | Health data is never shared with advertisers |
| Soft deletes | Deleted content is recoverable by admins for 30 days, then purged |
| Anonymous posting | Identity of anonymous posters is never exposed — even to moderators in public views |
| Privacy policy | Clear, plain-language privacy policy on landing page before signup |

### 5.4 Scalability

| Requirement | Approach |
|-------------|----------|
| Database | MongoDB Atlas with auto-scaling enabled |
| API server | Stateless Express.js — horizontally scalable |
| File storage | Cloudinary or AWS S3 for images — not stored on server |
| Session state | Stateless JWT — no server-side session store |
| Caching | Redis for frequently read data (educational content feed) in v2 |
| Indexing | All high-frequency query fields indexed (see DATABASE.md) |

### 5.5 Accessibility

| Requirement | Standard |
|-------------|----------|
| Colour contrast | WCAG 2.1 AA minimum across all UI components |
| Keyboard navigation | All interactive elements reachable via keyboard |
| Screen reader support | Semantic HTML, ARIA labels on icons and toggles |
| Font size | Minimum 16px body text, scalable with browser zoom |
| Focus indicators | Visible focus rings on all interactive elements |
| Error messages | All form errors described in text — not colour alone |

### 5.6 Mobile Responsiveness

| Requirement | Detail |
|-------------|--------|
| Breakpoints | Mobile (< 768px), Tablet (768–1024px), Desktop (> 1024px) |
| Touch targets | Minimum 44×44px for all interactive elements |
| Calendar usability | Full cycle calendar functional on 375px viewport |
| Offline state | Graceful degradation — show cached data, clear "offline" indicator |
| Form inputs | Native mobile keyboard types used (number, email, date) |

---

## 6. Project Milestones

> Recommended implementation order based on dependency chains and user value delivery.

### Milestone Overview

| Milestone | Focus | Deliverable | Estimated Duration |
|-----------|-------|-------------|-------------------|
| **M1** | Foundation | Auth + Onboarding working end-to-end | Week 1–2 |
| **M2** | Core Product | Period Tracking + Symptom Logging | Week 3–5 |
| **M3** | Content | Educational Hub live with seed content | Week 6–7 |
| **M4** | Community | Forum with posts, comments, reactions | Week 8–11 |
| **M5** | Polish | Profile, settings, moderation, QA | Week 12–13 |
| **M6** | Launch | Production deployment, monitoring | Week 14 |

---

### Milestone 1 — Foundation

**Goal:** A user can sign in with Google, complete onboarding, and land on a working dashboard.

- [ ] Google OAuth 2.0 integrated
- [ ] JWT auth middleware working
- [ ] `users` collection live in MongoDB Atlas
- [ ] Onboarding flow complete
- [ ] Basic dashboard shell renders
- [ ] Protected route handling working
- [ ] Profile view and edit functional

---

### Milestone 2 — Core Product

**Goal:** A user can log their period, track daily symptoms, and see their cycle on a calendar.

- [ ] `cycle_logs` collection and API routes live
- [ ] Log period start / end from dashboard
- [ ] Daily flow intensity logging
- [ ] `symptom_logs` collection and API routes live
- [ ] Full daily symptom log form functional
- [ ] Cycle calendar view with phase colours
- [ ] Dashboard cycle summary card live
- [ ] Symptom history view functional

---

### Milestone 3 — Educational Hub

**Goal:** Admin can publish content. Users can browse, read, and bookmark articles.

- [ ] `educational_content` collection live
- [ ] Admin role gate on content creation routes
- [ ] Content feed with filters and search
- [ ] Full article detail page with markdown rendering
- [ ] "Was this helpful?" voting functional
- [ ] `bookmarks` collection live
- [ ] Bookmark toggle on articles functional
- [ ] Saved articles section in profile

---

### Milestone 4 — Community Forum

**Goal:** Users can post, comment, react, and report content in a moderated community.

- [ ] `posts` collection and API routes live
- [ ] Community feed with pagination and filters
- [ ] Create post form with anonymous toggle
- [ ] `comments` collection live
- [ ] Top-level comments and one level of nested replies
- [ ] `reactions` collection live
- [ ] 5-type reaction system on posts and comments
- [ ] Report / flag flow functional
- [ ] Basic moderator soft-delete panel
- [ ] Banned user enforcement

---

### Milestone 5 — Polish and QA

**Goal:** The full product is stable, accessible, responsive, and ready for real users.

- [ ] Notification preference settings functional
- [ ] Privacy settings functional and enforced
- [ ] All API endpoints rate-limited
- [ ] Input sanitisation on all write routes
- [ ] WCAG 2.1 AA audit completed
- [ ] Mobile responsiveness tested on 375px, 768px, 1280px
- [ ] Error states handled gracefully across all pages
- [ ] Loading skeletons on all async data

---

### Milestone 6 — Launch

**Goal:** Adira v1 is live in production and observable.

- [ ] MongoDB Atlas production cluster configured
- [ ] Environment variables secured in production
- [ ] Backend deployed (Render / Railway)
- [ ] Frontend deployed (Vercel)
- [ ] Custom domain configured with HTTPS
- [ ] Error monitoring live (Sentry)
- [ ] Basic analytics live (Plausible or self-hosted)
- [ ] Privacy policy and terms of service published
- [ ] Landing page updated to reflect live product

---

*Adira FEATURES.md — v1.0 | Built with care for women's health*
