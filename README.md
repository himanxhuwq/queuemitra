# QueueMitra

**Your hospital token, without the queue.** QueueMitra turns the hospital OPD queue into a token on
your phone. Patients book a slot in three taps, or by chatting with a **Gemini** assistant in
**Bengali, Hindi or English**, then watch their turn live instead of standing in line. The hospital
runs every queue from one admin dashboard.

Built for hackathon problem #5, *Hospital Queue Management*. QueueMitra handles appointments and
queues only. It never gives medical advice; in an emergency it sends people to Casualty / 112.

![QueueMitra landing page](docs/screens/landing.png)

## What it does

### For patients (no login, no app to install)
- **Book in 3 taps:** pick the doctor, pick a free 15-minute slot, type your name and mobile. The
  token comes instantly.
- **Ask Gemini instead:** type, or tap the mic and speak ("I want to see the ENT doctor tomorrow").
  Gemini checks real free slots, repeats the details, and books through function calling. Replies
  can be read aloud.
- **Phone check (OTP):** booking and cancelling need a 6-digit code sent to the mobile number, in
  the form, on the token page and in the Gemini chat.
- **Track your token:** type the code (like `E-12`) to see how many people are ahead and the
  estimated wait, updating live. There is also a public live queue board.
- **Emergency first:** an "Emergency / call 112" button on every page. If the chat mentions chest
  pain, bleeding, unconsciousness and similar words, the 112 message shows before Gemini is called.
- **Made for everyone:** three languages, large readable text, high contrast, keyboard access, and
  no account needed.

![Booking page with the Gemini assistant](docs/screens/book.png)

### For the hospital (admin login only)
- **Manage tokens and slot requests:** every booking from the form, Gemini or reception in one
  place, with Call next, Done, No-show and Priority per department.
- **Today's numbers:** tokens, waiting, seen and no-shows, by department.
- **Gemini usage board:** messages, tool calls, bookings made by the assistant, emergency redirects.

![Hospital dashboard](docs/screens/hospital-dashboard.png)

<img src="docs/screens/landing-bengali-phone.png" alt="Landing page in Bengali on a phone" width="260">

## How Gemini is used

The assistant runs on the server with the Google Gen AI SDK (`@google/genai`, default model
`gemini-3.5-flash-lite`) and **function calling**. Gemini can only act through these tools, and every
argument is re-checked with the same validation the booking form uses:

| Tool | What it does |
|---|---|
| `get_hospital_info` | Departments, doctors, rooms, hours, visiting hours, documents to bring |
| `check_slots` | Free 15-minute slots for a department on a date |
| `send_phone_code` / `verify_phone_code` | Sends and checks the 6-digit code for the mobile number |
| `book_appointment` | Books the slot and returns the token (only after the number is verified and the user says yes) |
| `get_queue_status` | Position and estimated wait for a token |
| `cancel_booking` | Cancels a waiting token (verified number only) |

Emergency words are caught before Gemini is called. Full phone numbers are never shown back; only
the last 4 digits.

## Run it

You need Node.js 20 or newer.

```bash
cd app
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run build
npm start                    # http://localhost:3000
```

For development: `npm run dev`. Checks: `npm run typecheck`, `npm run lint`, `npm test`,
`npm run test:e2e`.

### Settings (`app/.env.local`)

| Setting | What it does | If empty |
|---|---|---|
| `GEMINI_API_KEY` | Turns the assistant on (free key from Google AI Studio) | The assistant says "offline"; the form still works |
| `GEMINI_MODEL` | Gemini model to use | `gemini-3.5-flash-lite` |
| `HOSPITAL_ADMIN_EMAIL` / `HOSPITAL_ADMIN_PASSWORD` | The hospital admin login at `/login` | Demo login `admin@samplecity.hospital` / `Admin@2026` |
| `STAFF_PIN` | PIN for the reception screen at `/staff` | Demo PIN `4321` |
| `SMS_WEBHOOK_URL` | Where phone codes are sent for delivery by an SMS gateway | **Demo mode:** no SMS is sent; the code is shown on screen, labelled "Demo mode" |

The demo logins are printed here on purpose so judges can try the app. **Set your own on any public
deploy.**

## Pages

| Page | Who | What |
|---|---|---|
| `/` | Everyone | Landing: "Book an appointment" or "Track your token" |
| `/book` | Patients | 3-step booking form and the Gemini assistant |
| `/track`, `/token/E-12` | Patients | Live position and wait for a token, cancel with phone code |
| `/queue` | Everyone | Live queue board for all departments |
| `/login`, `/hospital` | Hospital admin | Sign in, then the admin dashboard |
| `/staff` | Reception | Walk-ins, call next, pause a queue (PIN) |

## Safety and heavy load

- Every input is validated on the server with zod; request bodies are capped at 16 KB.
- Rate limits per visitor and overall caps on booking, cancelling, phone codes and Gemini calls, so
  one person can't use up the free Gemini quota. Failed admin logins lock out after repeated tries.
- Phone codes expire after 5 minutes, allow 5 tries, and can be resent after 30 seconds.
- Admin passwords are hashed with scrypt. Sessions use httpOnly, SameSite cookies.
- Security headers, including a Content Security Policy, on every page.
- Tests: Vitest unit tests for the store, rate limits and agent tools; Playwright end-to-end tests
  in Chrome and Safari for the patient journeys, staff flows and security checks.

## Honest limits of this demo

- All hospital data is fake demo data ("Sample City Hospital", "Dr. Sample …").
- Data lives in memory on one server, so a restart clears it. The store is one module
  (`app/src/server/store.ts`), ready to be swapped for Postgres.
- Real SMS needs an Indian SMS gateway (for example 2Factor or MSG91) with a DLT-registered template.
  Until `SMS_WEBHOOK_URL` is set, codes are shown on screen.

More technical detail on the backend: [`app/README.md`](app/README.md).
