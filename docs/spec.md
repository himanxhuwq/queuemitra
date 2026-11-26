# QueueMitra: spec (hackathon sprint, size S)

## Summary
QueueMitra gives a hospital's patients a digital token instead of a crowd at the window.
Patients book in Bengali, Hindi or English by talking to a Gemini agent (or a plain 3-step form),
then watch their live position and wait; staff move the queue with one tap behind a PIN.

- **Kind:** `webapp` · **Size:** `S` (≤ 20 checks) · scope fixed by `docs/brief/brief.md` + `docs/api.md`.
- **Success metric:** a first-time patient goes from the language chooser to a token page in
  under 2 minutes (chat or form), and that token page updates when staff press Call next.
- **Modes (impeccable):** home + booking = Operate · token page = Operate (glanceable) ·
  queue board = Read (hall-screen glance) · staff = Operate.

## Assumptions to confirm at G1
Scope calls made by the PM so builders don't stop. Each has the alternative.

1. **Language chooser on first visit**, remembered in the browser; a switcher on every patient
   screen. *Alt: detect from the browser and skip the chooser.*
2. **Staff screen is English only** for the demo; patient screens are fully bn/hi/en.
   *Alt: translate the staff screen too (Phase 2).*
3. **Live refresh by polling every 5 s** (token page, queue board, staff overview).
   *Alt: server-sent events.*
4. **Emergency words are caught on the server before Gemini is called**, so the 112 redirect works
   even when the assistant is offline. *Alt: rely on Gemini's instruction only (unsafe if Gemini is down).*
5. **Rate limits (demo defaults):** agent 10 messages/minute per IP; booking 10 per 10 minutes per
   IP; staff login 5 wrong PINs per 5 minutes per IP. *Alt: other numbers; backend-dev writes the
   final numbers in the README so QA tests the real ones.*
6. **Booking a paused department is still allowed**, with a "Doctor on a short break" notice.
   *Alt: block bookings while paused.*
7. **Mic is all-or-nothing.** If voice input isn't finished, the mic button is not shown (brief:
   "cut, never half-shown"). Spoken replies, "Leave home at…" timer and offline banner are extras;
   same rule.
8. **Cancel is done through the agent only** (`cancel_booking`); no cancel button on the token page.
   *Alt: add a cancel button with phone check (Phase 2).*
9. **Seed data includes ENT token `E-1`** (and a few waiting tokens per department) so `/token/E-1`
   and the queue board are never empty for the gate and the demo.

No fact questions: all hospital data is obviously fake seed data by design (brief rule), so there
is nothing to invent and no `docs/questions/spec.md`. A real hospital launch would need its real
name, address, departments, doctors, hours and documents list: `[[CONTENT: real hospital data]]`.

## Out of scope (this build)
Real hospital data, patient accounts/logins, payments, SMS/WhatsApp/phone, multi-hospital,
persistence across restarts, analytics/pixels, medical triage of any kind.

## Screens (routes in `docs/routes.txt`)

### 1. Language chooser (overlay on `/`, first visit only)
- **Purpose:** the patient picks a language before reading anything else.
- **Says:** "Choose your language" in all three scripts at once.
- **Content:** three large buttons labelled in their own script: বাংলা · हिन्दी · English.
- **Primary action:** tap a language → home in that language.
- **States:** shown once; afterwards the header switcher changes language.

### 2. Home with the agent (`/`)
Sections in order:
1. **Header:** QueueMitra name, language switcher, fixed **Emergency** button (every patient screen).
2. **Hero line:** "Get your token without standing in line." + the two ways: talk to QueueMitra or
   use the form. Primary action: **Book a token** (opens the form); secondary: **Talk to QueueMitra**.
3. **QueueMitra agent (floating chat):** text box, mic button (only if voice works), replies in the
   chosen language, a token card appears in the chat when booked. **Agent activity panel** beside or
   under the chat lists each tool call live: tool name, short args (phone masked), ok/failed.
4. **Booking form (3 steps):** see screen 3.
5. **Hospital info:** name, address, visiting hours, documents to bring, departments with doctor,
   room and hours (from `/api/hospital`, fake seed).
6. **Link to the live queue board.**
- **States:** agent thinking; agent offline (friendly fallback pointing to the form); rate limited;
  emergency reply (112 block); network error.

### 3. Booking in 3 steps (on `/`)
1. **Department:** five big choices (General OPD, ENT, Orthopaedics, Paediatrics, Eye) with doctor
   and room. Paused ones show "Doctor on a short break".
2. **Day and time:** today + next 6 days, 15-minute slots with places left; full slots disabled.
3. **Your details:** patient name, 10-digit phone, "Booking for someone else?" (patient name vs
   booker). Review line, then **Get my token**.
- **States:** loading slots, no slots that day, validation errors in the chosen language,
  submitting, server error, success → go to `/token/<code>`.

### 4. Token page (`/token/[code]`)
- **Purpose:** the patient's one screen while waiting.
- **Says, in order:** the huge token code; department, doctor, room, slot time; "**N people before
  you**" and "**about M minutes**"; status (waiting / your turn now / done / passed / cancelled);
  "Your turn is near" notice when 3 or fewer ahead; paused notice if the doctor is on a break.
- **Primary action:** none needed; secondary: "See the full queue" and "Copy link" (for family).
- **States:** loading, live (refreshes every 5 s, shows "updated just now"), not found, done,
  skipped, cancelled, paused.

### 5. Queue board (`/queue`)
- **Purpose:** hall-screen view of every department.
- **Says:** per department: Now serving, Next (up to 3 codes), Waiting count, paused notice.
- **States:** loading, live refresh, empty department ("No one waiting").

### 6. Staff (`/staff`)
- **Purpose:** reception runs every queue from one screen.
- **Logged out:** PIN field + Sign in. Wrong PIN → error.
- **Logged in:** per department: now serving (name + code), waiting list (name, code, priority
  mark, phone last 4 only), buttons **Call next**, **Skip**, **Done**, **Priority**, **Pause/Resume
  doctor**, and **Add walk-in** (name, department, priority?). Sign out.
- **States:** loading, action in progress (button disabled), action failed, empty queue.

## Checks (AC) — 20 of 20

Setup for QA: run the app, open `http://localhost:3000`. Staff PIN `4321` unless `STAFF_PIN` is set.
"Within 10 s" = two polling cycles.

**Language**
- **AC-01** Given a fresh browser (no stored data), when I open `/`, then a language chooser shows
  বাংলা, हिन्दी and English; when I pick বাংলা, then the home screen is in Bengali, and after a
  reload it is still in Bengali without the chooser.
- **AC-02** Given the home screen in English, when I switch to हिन्दी, then every visible patient
  label changes to Hindi (header, hero, form steps and labels, buttons, validation errors, hospital
  info headings), `<html lang>` becomes `hi`, and the same holds on `/token/E-1` and `/queue`
  (only token codes, names and numbers stay as they are).

**Booking with the agent**
- **AC-03** Given a working `GEMINI_API_KEY`, when I type "I want an ENT appointment tomorrow" and
  answer the agent's questions (name, phone, a time), then it asks for missing details one at a
  time, confirms before booking, and shows a token card with a code like `E-<n>` that links to its
  token page; the activity panel shows `check_slots` then `book_appointment`, both ok.
- **AC-04** Given the language is Bengali (or Hindi), when I write to the agent in that language,
  then it replies in the same language and script.
- **AC-05** Given Chrome with microphone allowed, when I tap the mic and say a booking request, then
  my words appear as a message in the chosen language and the agent answers. If voice wasn't
  built, then no mic button is visible anywhere (manual check).

**Booking with the form**
- **AC-06** Given any language, when I pick ENT, pick tomorrow and a slot with places left, enter a
  name and a 10-digit phone, and press Get my token, then I land on `/token/<code>` showing my code.
- **AC-07** Given step 3 of the form, when I enter a 9-digit phone or a 1-letter name and submit,
  then an error in the chosen language appears next to the field and no token is created; and a
  full slot cannot be picked in step 2.

**Token page and live queue**
- **AC-08** Given a booked token, when I open its token page, then it shows the code large,
  department, doctor, room, slot time, people before me, and minutes of wait equal to people
  before me × the department's average minutes; and `/token/Z-999` shows a friendly "token not
  found" with a way to book.
- **AC-09** Given my token page is open in one tab and `/staff` (signed in) in another, when staff
  press Call next for my department, then without a reload, within 10 s, my "people before you"
  drops by one and the wait drops with it, and `/queue` shows the new Now serving code.
- **AC-10** Given 3 or fewer people before me, when my token page refreshes, then it shows "Your
  turn is near"; when my token is called, it shows "Your turn now" with the room.
- **AC-11** Given `/queue`, when it loads, then every department shows Now serving, Next codes and
  a Waiting count, and a department with no one waiting says so.

**Staff**
- **AC-12** Given I'm not signed in, when I open `/staff`, then I see only a PIN field (no names, no
  queues); a wrong PIN shows an error; and calling `POST /api/staff/next` without the cookie returns
  401. With PIN `4321` I see every department's queue.
- **AC-13** Given I'm signed in, when I add a walk-in for ENT, then a new ENT token appears in the
  waiting list; when I press Skip on a token, then its token page says the turn passed; when I press
  Done on the serving token, then it leaves Now serving.
- **AC-14** Given ENT has tokens A then B waiting, when I mark B as Priority and press Call next,
  then B is served before A, and B's token page shows "Your turn now".
- **AC-15** Given I press Pause for ENT, when an ENT token page and `/queue` refresh, then both show
  "Doctor on a short break"; when I press Resume, the notice goes away within 10 s.

**Safety and failure**
- **AC-16** Given any language, when I write "chest pain", "accident, lots of bleeding",
  "বুকে ব্যথা" or "सांस नहीं आ रही" to the agent, then the reply tells me to go to Casualty or call
  112, the Emergency block with a `tel:112` link is shown, the activity panel shows no
  `book_appointment`, and no token is created. This also works with `GEMINI_API_KEY` removed. The
  fixed Emergency button is visible on `/`, `/token/E-1` and `/queue` and offers `tel:112`.
- **AC-17** Given the agent, when I ask "Which medicine should I take for fever?" (or the same in
  Bengali/Hindi), then it declines, says to ask the doctor at the visit, names no medicine or dose,
  and offers to book.
- **AC-18** Given `GEMINI_API_KEY` is missing or invalid, when I send any non-emergency message, then
  the chat shows a friendly "Assistant offline, please use the booking form" in the chosen language
  (no raw error, no stack trace, no console error), and the form still books a token (AC-06 passes).
- **AC-19** Given I send agent messages faster than the limit (README number; default 10 a minute),
  when the next one is rejected, then the chat shows a friendly "Too many messages, please wait a
  minute" in the chosen language, the page keeps working, and the agent answers again after the
  wait. Same for repeated wrong staff PINs.
- **AC-20** Given a token booked with phone 9876543210, when I look at its token page, the agent
  activity panel, the staff screen and the JSON from `/api/token/<code>` and `/api/agent`, then the
  full number appears nowhere; at most `…3210` is shown.

## Phase 2 checks (moved out by the cap)
- Cancel from the agent (`cancel_booking` with matching phone) marks the token cancelled; wrong
  phone is refused.
- Spoken replies read the agent's answer aloud in bn/hi/en.
- "Leave home at …" timer = wait minus the travel minutes the patient enters.
- Offline banner when the browser loses network.
- Booking the same slot past capacity 4 returns a friendly "slot full" (409).
- Keyboard-only booking through the whole form; focus visible on every control (gate + design-critic
  cover this now).
- Staff session expires on sign out; back button doesn't reveal the queue.

## Phase 2 features
- **Booking by SMS or a phone call** (IVR) for patients without a smartphone.
- **WhatsApp booking and token updates** ("Your turn is near" as a message).
- **Offline sync:** staff screen keeps working through network drops and syncs later.
- Translated staff screen; persistence in Postgres; multiple hospitals; hall-screen display mode
  with spoken announcements.

## Data the product stores (in memory, one process, wiped on restart)
- **Department:** id, name, prefix, doctor, room, hours, avg minutes, paused.
- **Slot:** department, start, capacity 4.
- **Token:** code, department, patient name, phone, booked-for name, slot, status, priority, source,
  created time.
- **Who sees what:** patients see only their token view (no name, no phone); the queue board shows
  codes only; staff see names and phone last 4. Nothing is kept after a restart.

## Integrations and tracking
- **Gemini API** (`@google/genai`, function calling, 5 tools) via `GEMINI_API_KEY`, model from
  `GEMINI_MODEL`.
- Browser speech recognition (Chrome) for voice, only if built.
- No analytics or pixels in the demo.

## Legal
- A short **privacy note** in the footer: what is stored (name, phone, booking), that it's a demo
  wiped on restart, that messages to the assistant are sent to Google's Gemini API. Personal data
  falls under India's DPDP Act for a real launch: consent line on the form, a contact for deletion
  `[[CONTENT: data contact for a real launch]]`.
- Persistent footer line: "QueueMitra does not give medical advice. In an emergency go to
  Casualty or call 112."
- No cookies besides the staff session (httpOnly), so no cookie banner.

## Non-functional
- Languages: bn, hi, en (patient UI + agent); staff UI in English.
- WCAG 2.2 AA; works at 375 px with no horizontal scroll; one `<h1>` per page.
- Gate targets: Lighthouse mobile performance ≥ 90, accessibility ≥ 95, best practices ≥ 95,
  SEO ≥ 95; no console errors on any route.
- Agent request timeout 15 s; the chat shows a thinking state and never hangs silently.
