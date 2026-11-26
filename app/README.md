# QueueMitra

A digital queue for a hospital's outpatient desk: patients book a slot (by chatting with a Gemini
assistant in Bengali, Hindi or English, or with a plain form), get a token, and watch their live
position and wait. Reception runs every queue from one PIN-protected screen.
All hospital data is fake demo data ("Sample City Hospital", "Dr. Sample …").
QueueMitra never gives medical advice. In an emergency, go to Casualty or call 112.

## Run it

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY to turn the assistant on
npm run dev                  # http://localhost:3000
```

Production: `npm run build && npm start`. Checks: `npm run typecheck`, `npm run lint`, `npm test`.

| Setting | What it does | Default |
|---|---|---|
| `GEMINI_API_KEY` | Turns the assistant on. Get one free at Google AI Studio. | empty: the assistant says "offline", everything else works |
| `GEMINI_MODEL` | Which Gemini model the assistant uses | `gemini-3.5-flash-lite` |
| `HOSPITAL_ADMIN_EMAIL` | Email of the one hospital admin account (sign in at the login page) | `admin@samplecity.hospital` (demo only) |
| `HOSPITAL_ADMIN_PASSWORD` | Its password | `Admin@2026` (demo only). **Change both on any public deploy**: these defaults are printed here. |
| `STAFF_PIN` | PIN for the staff screen at `/staff` | `4321` (demo only). **Set your own on any public deploy**: this default is printed here. |

## How the backend works

- **One small server, data in memory.** Everything lives in `src/server/store.ts`: five sample
  departments, their 15-minute slots for today and the next 6 days, and every token. It is filled
  with sample patients when the server starts (so `/token/E-1` always exists) and wiped on restart.
  No database is needed for the demo.
- **Booking rules are checked on the server.** A slot holds at most 4 patients. One phone number can
  hold only one active token per department per day. A department issues at most 300 tokens a day.
  Token numbers count up per department (`E-1`, `E-2`, …) and never repeat while the server runs,
  so a code always points to one booking.
- **The queue order** is: priority patients first, then by slot time, then by booking order.
  "People before you" counts everyone waiting ahead plus the patient being seen.
  The wait is people before you × the department's average minutes per patient.
- **Staff screen.** The PIN is checked on the server and swapped for a random session in an
  httpOnly, SameSite=Strict cookie (8 hours). Every staff action checks that cookie first; without
  it the answer is 401. The overview answers `{ signedIn: false }` (no names, no queues) instead.
- **Accounts.** Patients sign up with name, email and password (sign-up only ever creates patients) and
  see their own tokens. The one hospital account comes from the env settings above and opens every staff
  screen without the PIN. Passwords are hashed with scrypt and a random salt. Sessions are a random id in
  an httpOnly, SameSite=Lax cookie (`qm_session`, 8 hours). A wrong email and a wrong password get the same
  message; sign-in is limited to 5 tries a minute per visitor, and 30 wrong tries in 5 minutes from
  anyone pause sign-in for 5 minutes. Accounts live in memory, so they are wiped on restart.
- **Privacy.** Patients see only their token (no name, no phone). Staff see names and the last 4
  digits of the phone. A full phone number never leaves the server, including in assistant replies.
- **Every input is checked** with zod (`src/lib/contracts.ts`), with tight length limits, and request
  bodies over 16 KB are refused.
- **Security headers** (content security policy, no framing, no sniffing) are set in `next.config.ts`.

### Rate limits (the real values, per minute)

| What | Limit | What the visitor sees when over it |
|---|---|---|
| Assistant messages (`/api/agent`), per visitor | 8 | "Too many messages. Please wait a minute…" in their language (429) |
| Assistant messages, all visitors together | 12 | "Assistant busy, please use the booking form" (429) |
| Bookings (`/api/book`), per visitor | 10 | "Too many requests. Please wait a minute…" (429) |
| Bookings, all visitors together | 60 | same |
| Cancels, per visitor | 10 | same |
| Cancels, all visitors together | 60 | same |
| Staff PIN attempts (`/api/staff/login`), per visitor | 5 | same |
| Wrong staff PINs, all visitors together | 10 in 5 minutes | staff login locked for 5 minutes, even with the right PIN (429) |
| Other staff actions | 120 | same |
| Reading slots, tokens and queues | 300 | same |

Emergency messages are never limited: they always get the 112 reply.
The limits use a token bucket in the server's memory: one token comes back every
60 / limit seconds (for the assistant, one message every 7.5 seconds). With several server
instances, each would keep its own count. "Per visitor" means per IP address on Vercel, where the
platform sets `x-forwarded-for`. Anywhere else (a laptop demo) that header could be faked, so each
browser gets an anonymous device id instead: a random value in an httpOnly cookie (`qm_device`, set
by `src/proxy.ts` on the first visit, used only for these limits). The id is signed with a secret the
server makes when it starts; requests without a valid signed id (a made-up cookie) share one count.
The two "all visitors together" limits stop anyone who clears cookies to dodge their own limit.

### Where Gemini is called

- `src/server/gemini.ts` is the only file that talks to Gemini (`@google/genai`). The key is read
  from `GEMINI_API_KEY` on the server; it never reaches the browser.
- `src/server/agent.ts` runs the conversation with **Gemini function calling** and five tools:
  `get_hospital_info`, `check_slots`, `book_appointment`, `get_queue_status`, `cancel_booking`.
  The tools call the same store functions as the public routes, so the assistant can do only what a
  patient can do; no staff action is reachable.
- Safety around it:
  - **Emergency words** (accident, bleeding, unconscious, chest pain, can't breathe… in English,
    Hindi and Bengali) are caught on the server **before** Gemini is called, so the "go to Casualty
    or call 112" reply works even with no key.
  - The system instruction keeps it to hospital and queue topics, never medical advice, short simple
    sentences, one question at a time, and a confirmation before booking. It replies in the
    language the visitor chose, unless they clearly write in another one.
  - Every tool argument from Gemini is checked again with zod before it runs. At most 4 tool rounds
    per message, then Gemini must answer in words.
  - At most 3 Gemini conversations run at once, with a short waiting line of 6; past that the
    visitor gets "Assistant busy, please use the booking form" (429).
  - Each Gemini call has a 15-second timeout and one retry on a server error. A missing key, an
    exhausted quota or any error gives "Assistant offline, please use the booking form" (503),
    in English, Hindi or Bengali.
  - The reply includes `actions[]`, one line per tool call (phone masked), which the Agent activity
    panel shows live.

## Screens

| Route | What it is |
|---|---|
| `/` | First visit: a big language chooser (বাংলা / हिंदी / English, saved for next time). Then: "Tap and speak" (voice, Chrome) or a 3-step form (doctor, then day and time, then name and phone) that ends on your token. The QueueMitra assistant floats on the right (open by default on desktop) with its **Agent activity** list showing every Gemini tool call. |
| `/token/[code]` | The token ticket: huge number, people before you, about how many minutes, "Your turn is near" at 3 or fewer, "Your turn now" when called, a doctor-break notice, a "leave home at" helper and cancel. Refreshes every 3 s. |
| `/queue` | Hall-screen board for every department: now seeing, next 3, waiting count. Refreshes every 3 s. |
| `/staff` | PIN sign-in, then per department: Call next, Done, Skip, Priority, Pause/Resume doctor, and Add walk-in. Refreshes every 3 s. |

Every patient-facing word comes from one dictionary, `src/lib/i18n.ts` (en, hi, bn); the emergency
button (`tel:112`) is fixed on every page.

## Built with AI assistance (declared)

This project was built with AI tools, as MLH rules require us to declare:

- **Claude Code** (Anthropic) wrote most of the code, tests and documentation.
- **Forge**, a multi-agent setup running on Claude Code, split the work between agents: inspiration
  scouts, a product manager (spec), an architect (API contract), an art director (design), a
  frontend developer (pages), a backend developer (this server, the queue logic and the Gemini
  agent), and reviewers for code, design, QA and security.
- **Google Gemini** (`gemini-3.5-flash-lite` by default) powers the in-app assistant at runtime.

A human (the team) directed the work, chose the design, and reviewed and approved the result.
