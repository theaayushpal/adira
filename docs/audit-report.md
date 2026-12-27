# ADIRA audit report

28 December 2026. Checked version: commit `3c8ce6c`. No application code was changed during the audit. All tests used throwaway databases and fake users. Your real database was not touched.

## Update: all 20 problems are fixed

28 December 2026. The rest of this report describes the app **before** the fixes.

| ID | What happens now |
|---|---|
| H1 | "Regular" needs the longest and shortest of the last 6 cycles to be within 7 days |
| H2 | Steady cycles from 15 to 90 days get their own average. Settings accepts 15 to 90 too |
| M1 | One gap about twice as long as the others is treated as a forgotten period and left out |
| M2 | Cycles that vary show a date range plus the most likely day |
| M3 | Newer cycles count more |
| M4 | The Dashboard also asks "Has your period ended?" |
| M5 | The source text says when the cycle length is only a default |
| M6 | The cycle bar uses the real length of a finished period |
| M7 | The health check fails (503) when the database is lost |
| M8 | With `SERVE_CLIENT=true` the server also shows the website, so one address is enough |
| L1 | Stored phases use the cycle that starts with that period. Older records refresh at the next period change |
| L2, L3 | Settings accepts periods of 1 to 11 days |
| L4 | The calendar loads 50 periods. The list shows 10 at a time |
| L5 | The first day is never below day 1 |
| L6 | Dates that don't exist are refused |
| L7 | Empty symptom entries are refused |
| L8 | A save that clashes with another tab is tried once more |
| L9 | New passwords over 72 bytes are refused with a clear message |
| L10 | The fertile window can't start before the period does, and the Dashboard says when it can overlap the period |

**Tests after the fixes:** 95 of 95 server tests and 56 of 56 website tests pass, and the website builds. 1,467 random situations from 60 fake users matched a separate calculator with no differences.

**Simulated accuracy, before and after** (average miss in days, not real users):

| Cycles | Before | After |
|---|---|---|
| Steady | 1.3 | 1.3 |
| Normal | 2.6 | 2.6 |
| Irregular | 5.9 | 6.0, now shown as a range |
| Always long (about 50) | 16.8 | 3.0 |
| Always short (about 18) | 6.5 | 0.7 |
| One forgotten period | 3.2 | 1.2 |

For irregular cycles the range held the real date about 71% of the time. No app can predict these cycles exactly.

**Not tested:** Google sign-in, a real iPhone, and a real hosting service.

## 1. Overall health

**Good. No Critical problems.** The core date maths is right, records stay consistent, and users can't see each other's data. The problems are in how the app handles unusual cycles, and in a few labels that say something the data doesn't support.

| Level | Count | Items |
|---|---|---|
| Critical | 0 | |
| High | 2 | H1, H2 |
| Medium | 8 | M1 to M8 |
| Low | 10 | L1 to L10 |

## 2. Working correctly

- Cycle day, cycle length, averages, period length, next period, ovulation, fertile window, days left and days late.
- 28, 30, 35, 21 and 45-day cycles, late periods, month and year changes, 29 February, and clock-change dates.
- Adding, editing and deleting periods. Everything is recalculated after each change.
- Overlapping, duplicate, future, too old and too long periods are refused.
- Symptoms: every field saves and reads back. Several entries a day, editing, deleting and moving to another day work. Symptoms never change the cycle results.
- Insights totals, averages, percentages and charts.
- Sign-up, sign-in, sign-out, page refresh, protected pages, data still there after signing in again.
- A real double-click saves once. If the server is down, the user sees a clear message and the form keeps its answers.
- The six main pages fit a 375 px phone screen.

## 3. Bugs found

| ID | Level | Problem | Where |
|---|---|---|---|
| H1 | High | Irregular cycles can be called "Regular" | `period.service.js:313`, `client/src/lib/cycle.js:124` |
| H2 | High | People whose cycles are always over 45 or under 20 days never get their own average | `period.service.js` (`isUsableLength`) |
| M1 | Medium | One forgotten period can shift the estimate | same average |
| M2 | Medium | No date range is shown for irregular users | predictions and Dashboard |
| M3 | Medium | The estimate adapts slowly when a cycle changes | `period.service.js` (`getAverages`) |
| M4 | Medium | A period never marked as ended: Dashboard and Cycle Tracker disagree | `client/src/lib/cycle.js` |
| M5 | Medium | "Estimated from the periods you have logged" is shown when 28 days is only a default | `client/src/lib/cycle.js:32` |
| M6 | Medium | Dashboard cycle bar shows the average period, not the real one | `client/src/lib/cycle.js:106` |
| M7 | Medium | Health check says "healthy" when the database is lost | `server/src/routes/index.js:25` |
| M8 | Medium | Sign-in cookie will not work if website and server are hosted on two different sites | `authCookie.js:10` |
| L1 | Low | Hidden phase dates stored on old periods use the wrong cycle | `period.service.js:319` |
| L2 | Low | After 1-day periods, Settings refuses to save a new cycle length | `client/src/lib/cycle.js:144` |
| L3 | Low | 11-day average period: the estimate uses 11, Settings shows 10 | same line |
| L4 | Low | The calendar marks only the newest 10 periods | `PeriodPage.jsx:309` |
| L5 | Low | After flying west across the date line, "Day 0 of your period" can appear for a day | cycle day |
| L6 | Low | The API accepts 31 November for a period and saves 1 December. The website's date box can't send this | `period.validators.js` |
| L7 | Low | The API accepts an empty symptom entry. The website's form blocks it | `symptom.validators.js` |
| L8 | Low | Two saves at exactly the same moment (two tabs): one fails with "CSRF validation failed" | `api.js` |
| L9 | Low | Only the first 72 characters of a password count | `User.js` (bcrypt) |
| L10 | Low | With very short cycles the fertile window can fall inside the period (20-day cycle, 10-day period: fertile from day 2) | predictions |

## 4. Calculation errors

### H1. "Regular" shown for irregular cycles
- **Now:** only the newest cycle is checked. It is "Regular" if it is less than 7 days from the average of the ones before.
- **Why wrong:** one normal cycle hides big changes. ADIRA's own Learn article says a change of more than 7 to 9 days is worth mentioning.
- **Fix:** compare the longest and shortest of the last 6 cycles.
- **Data:** cycles of 23, 36, 27, 24, 31 days (13 days apart).
- **Expected:** Varies. **App showed:** Regular (seen on the Dashboard).
- In random tests, 226 of 769 "Regular" results had cycles more than 9 days apart.

### M1. One forgotten period
- **Now:** any gap from 20 to 45 days counts as one cycle.
- **Why wrong:** for someone with 21-day cycles, one forgotten period makes a 42-day gap, which is counted.
- **Fix:** leave out a gap that is about double the person's usual cycle.
- **Data:** periods starting 1 Jan, 22 Jan, 12 Feb, 26 Mar 2026.
- **Expected:** average 21, next 16 April. **App gave:** average 28, next 23 April.

### M6. Dashboard cycle bar
- **Now:** the bar always draws the average period length.
- **Why wrong:** it shows period days that did not happen, or hides days that did.
- **Fix:** use the real length once the period has ended.
- **Data:** two 7-day periods, then one that ended after 3 days.
- **Expected:** 3 days. **App showed:** 6 days. Insights showed 3.
- Wrong in 395 of 482 random cases. The next period date is not affected.

### L1. Stored phases of old periods
- **Now:** phases of a period use the length of the cycle before it.
- **Fix:** use the cycle that starts with that period.
- **Data:** a random history. **Expected ovulation:** 9 October. **App stored:** 15 October.
- Wrong in 3,601 of 4,209 random cases. No page shows these dates today.

## 5. Prediction accuracy

### H2. Very long or very short cycles
- **Now:** gaps outside 20 to 45 days are ignored, and the app falls back to the number in Settings (28 by default). Settings also stops at 20 and 45.
- **Why wrong:** a person with steady 50-day cycles is always told they are late.
- **Fix:** if the last few gaps are similar to each other, use them, even outside 20 to 45.
- **Data:** periods starting 1 Jan, 20 Feb, 11 Apr 2026.
- **Expected next:** 31 May. **App gave:** 9 May, then "11 days late" on 20 May.
- Same for steady 18-day cycles: expected 14 March, app gave 24 March.

### M2. No range for irregular cycles
- **Now:** one exact date for everyone. **Fix:** show a range such as "10 to 18 Jan" when cycles vary.

I made up 4,000 cycle histories of each type to see how far the date is from the real one. These are computer-made numbers, not medical data:

| Type | Average miss | Within 3 days |
|---|---|---|
| Steady (varies 1 to 2 days) | 1.3 days | 96% |
| Normal (varies about 3) | 2.6 days | 72% |
| Irregular (varies about 7) | 5.9 days | 36% |
| Long (about 50 days) | 16.8 days | 7% |

### M3. Slow to adapt
- **Now:** a plain average of the last 6 cycles. **Fix:** give newer cycles more weight.
- **Data:** 28, 28, 28, 28, 35, 35. **App:** average 30. If the change is lasting, the real next cycle is 35, so the date is 5 days early.

### M5. Misleading source text
- **Data:** one logged period. **Expected:** "a typical 28-day cycle". **App said:** "Estimated from the periods you have logged." Wrong in 56 of 698 random cases.

## 6. Symptom tracking

No calculation or saving errors. Only L7 (empty entry through the API). Two identical entries are allowed because several entries a day are allowed.

Not built, so not bugs: symptoms on the calendar.

## 7. Insights

No wrong numbers: 2,389 values matched my separate calculation. Period and cycle averages matched the Dashboard every time.

Not built, so not bugs: average severity, patterns by cycle phase, monthly trends, comparing one cycle with another.

## 8. Dashboard and page differences

- **M4.** Period started 16 days ago, never marked as ended. Cycle Tracker: "Has your period ended?" Dashboard: "Luteal phase, 12 days to go". Fix: show the same question on the Dashboard.
- **M6**, **L3** and **L4** above.
- Next period date, fertile window and averages matched between pages in every other case.

## 9. Security and data safety

**Passed:** another user can't read, change or delete your records. Signed-out visits are refused. An old session stops working after sign-out. Forged requests are blocked. Changing your own role or email through the API is ignored. Wrong passwords are blocked after 10 tries a minute. No known problems in the installed packages. `.env` and `server.zip` are not in git.

**To improve:**
- **M7.** Make the health check test the database.
- **M8.** Before hosting, serve website and server from one address. Found by reading the code, not by hosting it.
- **L9.** Limit passwords to 72 characters.
- The limit of 100 requests a minute is per internet connection. Many people on one college Wi-Fi share it. A page uses 3 or 4 requests.
- Not built: forgot password, change password, delete account.

## 10. Tests run

| Test | Result |
|---|---|
| Server tests | 80 of 80 passed |
| Website tests | 52 of 52 passed |
| Production build | Passed, with a warning that one file is over 500 kB |
| Cycle maths against my separate calculator: 60 fake users, 1,467 situations | All core dates matched. The failed extra checks are H1, M4, M5, M6 and L1 |
| 21 named scenarios (28, 30, 35 days, irregular, late, leap year and so on) | 28, 30, 35, 21 and 45 days, late, leap year and year change correct. Problems are H1, H2, M1, M3 to M6 and L5 |
| Insights: 200 fake histories | 2,389 of 2,389 values matched |
| Dates, time zones, saves at the same time | Passed, except L5, L6 and L8 |
| Privacy and attacks | Passed |
| Real pages with 6 fake users | Dates matched. H1, H2, M4 and M6 confirmed on screen |

My first Insights run showed 98 mismatches. That was a mistake in my test (it used a different time zone), and the corrected run matched.

**Not tested:** Google sign-in, a real iPhone, hosting, your real account and database.

## Suggested fix order

1. H1, H2, M1, M2, M3: better predictions and an honest pattern label.
2. M4, M5, M6: Dashboard matches the other pages.
3. M7, M8: before hosting.
4. L1 to L10: small clean-ups.
