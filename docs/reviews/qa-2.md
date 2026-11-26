# QA 2: QueueMitra (fix loop 2 of 2)

**Verdict: BLOCKED (1 🔴)**: QA-1's 🔴 is fixed. The new per-device rate limit can be dodged on a laptop server with a made-up cookie (checklist row 16). The fix is small; details under finding #1.

Build tested: production build of `fede9c4` (includes `5288716`), `next start -p 3300` **without** `VERCEL=1`, so this is the laptop setup the demo uses. No Gemini key: the AI checks stay **needs key**.

## What was re-tested
| Check | Result |
|---|---|
| The 8 QA-1 failures (form step 2 sideways scroll on phones, and the Chrome-phone form tests it broke: AC-06, AC-07 ×3, AC-20, the Bengali journey) | ✅ all pass on Chrome phone and Safari iPhone |
| Full pass, Chrome phone + Safari iPhone (run 1) | 65 passed, 0 failed, 27 skipped |
| Full pass, all four browsers (run 2) | 137 passed, 2 failed, 45 skipped. Both failures were test-side: the new `qm_device` cookie is also httpOnly, so my tests picked or cleared the wrong cookie. Tests fixed; those 3 tests re-run green |
| By hand: two devices each get their own assistant limit | ✅ Device A: 8 messages → 503 offline, the 9th → 429. Device B, same moment, typing in the UI → "Assistant offline, please use the booking form." (not "Too many"); the two `qm_device` values differ. Also automated as `AC-19c` (passes on both phones) |
| By hand: 375 px form end to end | ✅ Chrome at 375: step 2 `scrollWidth` 375/375; it opens on the first day with free times (Today, 26 Nov); tap a time, name, phone, Get my token → `/token/E-24`. Safari iPhone: 390/390 → `/token/E-25`. Day chips are a 3-column grid, nothing cut off |
| Next free day | Opens on the first day with free times (seen above). I did not force a "no times today" state this round |

Run 2 per browser: Chrome desktop 41 passed, 2 failed (test-side, fixed), 3 skipped. Chrome phone 32 passed, 14 skipped. Safari iPhone 33 passed, 13 skipped. Safari desktop 31 passed, 15 skipped. 0 flaky.

## Journeys (re-run on phones)
| flow | taps | finished on phone / Safari / desktop | friction found | video |
|---|---|---|---|---|
| Bengali chooser → 3-step form → token page | 4 + typing (language, department, time, Get my token; the day is pre-picked) | Chrome phone ✅, Safari iPhone ✅, desktop ✅ (QA-1) | none | `qa-2-journeys/book-bengali-form-<phone>.webm` |
| "chest pain" → 112 block | 2 | ✅ ✅ ✅ | none | `qa-2-journeys/emergency-chest-pain-<phone>.webm` |
| Token page updates on Call next | 0 | ✅ all four (run 2) | none | `qa-1-journeys/token-live-update-*.webm` |

Screens: `qa-2-journeys/qa2-chrome-375-step2.png`, `qa2-safari-iphone-step2.png`, and the two token pages.

## AC table (changes since QA 1 only; all others as in qa-1.md and still green in run 2)
| AC | test | Chrome | Safari |
|---|---|---|---|
| AC-06 | form → token page | ✅ ✅ (phone fixed) | ✅ ✅ |
| AC-07 | inline errors, full slot disabled, server error, double tap | ✅ ✅ (phone fixed) | ✅ ✅ |
| AC-19 | assistant 9th message → friendly 429; staff 6th PIN → wait message; **two devices own limits** (`AC-19c`) | ✅ | ✅ |
| AC-20 | phone never shown in full | ✅ ✅ (phone fixed) | ✅ ✅ |
| AC-03/04/05/17 | AI booking, languages, mic, medicine refusal | needs key | needs key |

## Findings
| # | severity | where | steps | expected | actual | evidence | owner |
|---|---|---|---|---|---|---|---|
| 1 | 🔴 | `/api/book` (also cancel and the per-visitor assistant count) on a laptop or any non-Vercel server | Send each request with a new made-up `qm_device` cookie (any 16–64 letters/digits) | Rapid requests still hit a limit (checklist row 16: "rapid requests → 429") | 15 rapid bookings with forged cookies → **15 × 400, never 429**. Without a cookie the same burst gets 429 after 10. The server accepts any id that looks right, so a script gets a fresh limit on every request. Before `5288716` the shared "direct" count capped this at 10/min. The assistant's global 12/min Gemini cap and the global wrong-PIN lockout still hold, so the cost is booking/cancel spam (filling slots), not the Gemini bill or PIN guessing. **Vercel is not affected** (it uses the IP). | `e2e/security.spec.ts` "SEC-16b" fails; curl probe in this session | backend-dev. Smallest fix: keep the per-device limit and add a global booking + cancel cap, like the assistant's (e.g. 60/min for everyone). Or sign the device id (HMAC with a server secret) and treat an unsigned id as "direct" |
| 2 | 🟢 | `/staff` and the API | Clearing cookies resets your per-visitor staff-login count | — | Same root cause as #1. Harmless: PIN guessing is still capped by the global 10-wrong-PINs-in-5-minutes lockout | AC-19 (staff) test had to keep the device cookie | backend-dev (fixed by #1's signing option) |

QA-1 findings: #1 🔴 fixed; #2 (next free day) fixed (opens on the first free day); #3 (shared limits on a laptop) fixed for real visitors, but it opened finding #1 above; #4 and #5 unchanged nits.

## Security checklist changes since QA 1
Row 16 **rate limits**: **FAIL off Vercel** (laptop or self-hosted: forged `qm_device` cookie dodges the per-visitor booking and cancel limits; no global booking cap). PASS on Vercel. All other rows unchanged from qa-1.md (10 PASS before, 9 N/A); SEC-1 to SEC-14 re-run green.

## Test changes this round
- `security.spec.ts`: SEC-2 and SEC-14 pick the staff cookie by name (not "the httpOnly cookie"); new **SEC-16b** forged-cookie burst.
- `staff.spec.ts`: AC-19 (staff) visits first to get its `qm_device` cookie and keeps it when it drops the staff cookie.
- `patient.spec.ts`: new **AC-19c** two devices, two assistant limits.
- Run without `VERCEL=1` now works (each test context gets its own `qm_device` cookie). Restart the server between full runs.
