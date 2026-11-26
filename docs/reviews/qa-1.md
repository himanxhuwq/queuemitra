# QA 1: QueueMitra (phase VI, hackathon sprint)

**Verdict: BLOCKED (1 🔴)**: one layout bug at form step 2 on phones. Everything else that can run without a Gemini key passes in Chrome and Safari.

Build tested: production build of `328c92a` (includes frontend-dev's design-1 fixes), `next start -p 3300`.
The server ran with `VERCEL=1` so that it trusts `x-forwarded-for`. Each test sends its own fake IP, so tests don't use up each other's rate limits. Without that, every request shares one bucket ("direct"). That is also what happens in a laptop demo: see D2 below.
No `GEMINI_API_KEY`, so the AI booking checks are marked **needs key**, not failed.

## Totals (run 2, all four browsers, after fixing test-side bugs from run 1)

| Browser | tests | passed | failed | skipped | flaky |
|---|---|---|---|---|---|
| Chrome desktop 1440 | 45 | 43 | 0 | 2 | 0 |
| Chrome phone 375 | 45 | 24 | 7 | 14 | 0 |
| Safari iPhone 13 (WebKit) | 45 | 31 | 1 | 13 | 0 |
| Safari desktop 1440 (WebKit) | 45 | 31 | 0 | 14 | 0 |
| **All** | **180** | **129** | **8** | **43** | **0** |

All 8 failures come from finding #1, and they failed the same way in run 1 and run 2, so none of them is flaky.
Run 1 also failed AC-20 ×4 and Safari-desktop keyboard. Both were test bugs, now fixed. AC-20 booked a token for tomorrow, which today's staff list doesn't show. Safari only moves Tab between form controls, so links need Option+Tab.
Skipped tests: the API-only security tests and the rate-limit tests run on one or two browsers each, the keyboard test runs on desktop only, the step-2 overflow test runs on phones only, and the AI checks need a key.

## Journeys (cognitive walkthrough, first-time patient from PRODUCT.md: phone, may not read English)

| flow | taps | finished on phone / Safari / desktop | friction found | video |
|---|---|---|---|---|
| Choose Bengali, then the 3-step form, then the token page | 5 + typing (language, department, day only if not today, time, Get my token) | Safari iPhone ✅, Chrome phone ❌ (#1), Chrome and Safari desktop ✅ | #1 the page scrolls sideways at step 2 on phones; #2 no "next free day" button when today is full | `book-bengali-form-<browser>.webm` |
| Token page updates when staff press Call next | 0 (watching) | all four ✅ (the count drops within 10 s, the wait drops with it, /queue shows the new Now seeing) | none | `token-live-update-<browser>.webm` |
| "chest pain" in the assistant shows the 112 block | 2 (open the assistant, Send), or 1 with the fixed Emergency bar | all four ✅ | none | `emergency-chest-pain-<browser>.webm` |

Videos: `docs/reviews/qa-1-journeys/`.

Walkthrough notes, step by step:
- **Language chooser** (Q1–Q4 ✅): three large tiles, each in its own script. The chosen language sticks after a reload.
- **Home** (Q2 ⚠️ on phones): the biggest control is "Tap and speak". The form sits below the fold under the heading "Or get your token in 3 steps". That heading is clear, but a visitor without voice has to scroll to find the form. Accepted by design (voice first).
- **Step 1, department** (✅): each tile shows the doctor and room, in the chosen language.
- **Step 2, day and time** (❌ on phones): the row of day chips makes the whole page 835 px wide. The visitor can pan sideways and lose the layout (#1). Today is pre-selected. If today has no times left, the visitor reads "No time left on this day" and has to find another day without help (#2).
- **Step 3, details** (✅): wrong input gets inline errors in the visitor's language, focus moves to the first wrong field, and nothing is sent to the server. A double tap sends one booking. A server error shows a message and keeps what was typed.
- **Token page** (✅): the big code, people before you, minutes, and a "Live. Updated …" line. The "Your turn is near" and "Your turn now, go to <room>" banners show at the right moments.

## Spec checks

| AC | test | Chrome | Safari |
|---|---|---|---|
| AC-01 | language chooser, Bengali kept after reload | ✅ ✅ | ✅ ✅ |
| AC-02 | switch to Hindi: labels, `html lang`, token page, board | ✅ ✅ | ✅ ✅ |
| AC-03 | agent books ENT tomorrow | **needs key** | **needs key** |
| AC-04 | agent replies in Bengali/Hindi | **needs key** | **needs key** |
| AC-05 | mic | **needs key** + manual (the "Tap and speak" button shows in Chrome) | n/a |
| AC-06 | form: ENT, tomorrow, slot → `/token/E-n` | desktop ✅, phone ❌ (#1) | ✅ ✅ |
| AC-07 | bad name/phone show inline errors, nothing booked; full slot disabled; server error; double tap | desktop ✅, phone ❌ (#1) | ✅ ✅ |
| AC-08 | token details, wait = position × average minutes, Z-999 not found + book link | ✅ ✅ | ✅ ✅ |
| AC-09 | live update on Call next (journey) | ✅ ✅ | ✅ ✅ |
| AC-10 | "Your turn is near" at 3 or fewer, "Your turn now" + room | ✅ ✅ | ✅ ✅ |
| AC-11 | board: Now seeing, Next, Waiting, "No one waiting" | ✅ ✅ | ✅ ✅ |
| AC-12 | signed out: only the PIN field; API 401; wrong PIN error; right PIN shows all 5 departments | ✅ ✅ | ✅ ✅ |
| AC-13 | walk-in appears; Skip shows "turn passed"; Done clears Now seeing | ✅ ✅ | ✅ ✅ |
| AC-14 | Priority is served first, its page says "Your turn now" | ✅ ✅ | ✅ ✅ |
| AC-15 | Pause shows the break notice on the token page and /queue; Resume clears it | ✅ ✅ | ✅ ✅ |
| AC-16 | emergency in en (×2), bn, hi shows the 112 block, `tel:112`, no `book_appointment`, works with no key; fixed Emergency button on `/`, `/token/E-1`, `/queue` | ✅ ✅ | ✅ ✅ |
| AC-17 | declines medicine questions | **needs key** | **needs key** |
| AC-18 | no key: friendly offline reply in Hindi, "Use the 3-step form" scrolls to the form, no raw error, no console error | ✅ ✅ | ✅ ✅ |
| AC-19 | assistant: 9th message in a minute shows "Too many messages…" and the page keeps working; staff: 6th PIN attempt shows the wait message (real limits: agent 8/min per visitor, staff login 5/min) | ✅ (desktop) | ✅ (iPhone) |
| AC-20 | phone `…3210` never shown in full: token page, token JSON, agent JSON, staff screen + overview JSON | desktop ✅, phone ❌ (#1 blocks the form) | ✅ ✅ |

Not run on purpose: the global wrong-PIN lockout (10 wrong PINs in 5 minutes). Triggering it locks staff sign-in for every test for 5 minutes. The per-visitor login limit was tested with the correct PIN instead.

## Findings, most serious first

| # | severity | where (page, browser, width) | steps | expected | actual | evidence | owner |
|---|---|---|---|---|---|---|---|
| 1 | 🔴 | `/` form step 2 "When do you want to come?", Chrome phone 375 and Safari iPhone 390 | Pick any department | Page stays 375/390 wide; the day chips scroll inside their row | `document.scrollWidth` = **835**. The Day `<fieldset>` grows to 786 px because fieldsets default to `min-inline-size: min-content`, so the inner `overflow-x-auto` row never limits it. The page pans sideways. In Chrome's phone mode, taps on the time buttons land on the hero block instead, so the 7 form tests fail there. | `e2e/explore.spec.ts` "EXP form step 2…" fails on both phones; `qa-1-journeys/book-bengali-form-chrome-phone.webm`. Likely one-word fix: add `min-w-0` to that `<fieldset>` in `BookingWizard.tsx` | frontend-dev |
| 2 | 🟡 | `/` form step 2, all browsers, after the day's last slot (e.g. after 21:00 for General OPD) | Open the form late in the day | ux.json: "No free time on Thu 27 Nov" + one button "Next free day: Fri 28 Nov" | Only "No time left on this day. Please pick another day.", with no button | code: `BookingWizard.tsx` `noOpenSlots` branch | frontend-dev |
| 3 | 🟡 | live demo on a laptop (not Vercel) | Several judges book or chat from their phones against the laptop | Each person gets their own limits | Off Vercel, everyone shares one count: **10 bookings and 8 assistant messages a minute for the whole room**. 10 wrong PINs in 5 minutes locks staff sign-in for everyone, even with the right PIN | `src/server/http.ts` `clientIp`, README rate-limit table | backend-dev (decide for the demo) |
| 4 | 🟢 | `/token/<code>` right after booking, all browsers | Book with the form, look at the DOM | — | Next keeps the previous page (the filled form, including the full phone number) hidden in the DOM, so Back shows it filled in. Only the visitor's own data on their own phone, never sent anywhere. Worth knowing on a shared phone. | AC-20 run 1 | frontend-dev |
| 5 | 🟢 | Safari desktop | Keyboard only | — | Tab skips links (a Safari setting, not an app bug); Option+Tab reaches the skip link and the form; focus rings visible | `EXP keyboard only` passes with Alt+Tab | — |

## Exploratory
- **Keyboard only** (Chrome and Safari desktop): the skip link comes first. Tab reaches the department buttons with a visible outline. Enter moves to step 2 and puts focus on the step heading. The day radios work with the arrow keys and form one tab stop. Enter on a time moves to step 3 and focuses its heading. No keyboard trap found.
- **375 px, no sideways scroll**: `/`, `/token/E-1`, `/queue`, `/staff` and the 404 page are all clean on both phones. Form step 2 is not (#1).
- **Console**: clean on `/`, `/token/E-1`, `/queue`, `/staff`, and on the 404 page apart from the 404 response itself, in all four browsers. The offline assistant reply logs nothing.
- **404**: `/nope-404` returns 404 with one `<h1>`.
- **Links**: the Emergency `tel:112` link is well formed on every patient page and in the 112 block.

## Security checklist (size S: QA marks every row), `e2e/security.spec.ts`, Chrome desktop

| # | Risk | Mark | Evidence |
|---|---|---|---|
| 1 | XSS | PASS | Walk-in name `<img src=x onerror=alert(1)>` renders as text on /staff, no dialog; CSP header present |
| 2 | CSRF | PASS | Staff cookie httpOnly + SameSite=Strict; cross-origin POST without cookie → 401 |
| 3 | SQL injection | N/A | No database (in-memory store) |
| 4 | NoSQL injection | PASS | `{"pin":{"$ne":null}}` → 400 |
| 5 | File uploads | N/A | No uploads |
| 6 | Path traversal | PASS | `/api/token/..%2F..%2F.env` → 404, no secrets |
| 7 | SSRF | N/A | Server fetches only the fixed Gemini host |
| 8 | Input validation | PASS | Bad phone, unknown department, 20 KB body → 4xx |
| 9 | CORS | PASS | No `Access-Control-Allow-Origin` for a foreign origin |
| 10 | IDOR | PASS | Token JSON has no name or phone; cancel with the wrong phone refused, status unchanged |
| 11 | Mass assignment | PASS | `status:"serving", priority:true` in a booking are not applied |
| 12 | Password resets | N/A | No passwords |
| 13 | Account enumeration | N/A | One shared staff PIN, no accounts |
| 14 | Sessions | PASS | After Sign out, the old cookie gets 401 |
| 15 | JWTs | N/A | Server sessions, no JWT |
| 16 | Rate limits | PASS | 11th booking a minute → 429; assistant 9th message → 429 friendly text; staff 6th login → 429 (but see #3 for the shared count off Vercel) |
| 17 | Front-end payment checks | N/A | No payments |
| 18 | Open redirects | N/A | No redirect parameters |
| 19 | Unsigned webhooks | N/A | No webhooks |

## Files
- Tests: `app/e2e/journeys.spec.ts`, `staff.spec.ts`, `patient.spec.ts`, `explore.spec.ts`, `security.spec.ts`, `helpers.ts`; `app/playwright.config.ts` (4 projects); `npm run test:e2e`.
- Run it: `npm run build && VERCEL=1 npm start -- -p 3300`, then `npm run test:e2e` (restart the server between full runs: the store and limits are in memory).
