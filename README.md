# QueueMitra

**Your hospital token, without the queue.**

QueueMitra turns the hospital OPD queue into a token on your phone. Patients book a slot in three taps, or just ask **Mitra**, an assistant built on **Google Gemini**, in **Bengali, Hindi or English**, then watch their turn live from anywhere instead of standing in line. The hospital runs every queue from one dashboard.

Built by **Team Ace** (Himanshu Kumar and Subhra Jyoti Roy) at **Hack The Day** (MLH Hack Days, Kolkata), for problem #5, *Hospital Queue Management*.

![Home screen](docs/screens/01-home.png)

## The problem

In most Indian government and district hospitals, the OPD day starts with a queue:

- **People queue for hours to get a token**, often from before sunrise, and then queue again outside the doctor's room.
- **Nobody knows how long the wait is.** Patients can't step away for food, medicine or rest without losing their place.
- **Crowded waiting areas** are hard on the elderly, the sick and parents with small children, and they spread infection.
- **Existing booking apps assume English, a smartphone habit and an account.** Many patients speak Bengali or Hindi, and won't install an app for one visit.
- **Reception staff juggle walk-ins, paper registers and priority cases** with no live view of each doctor's queue.

## Our solution

**QueueMitra gives every patient a token on their phone, in their language, with a live wait time, and gives the hospital one live view of every queue.**

| Job | How QueueMitra does it |
|---|---|
| **Token counter** | Book in 3 taps: pick the doctor, pick a free 15-minute slot, type your name and mobile. The token comes instantly. |
| **Help desk** | Mitra (Gemini) books for you by chat or voice in Bengali, Hindi or English, checking real free slots through function calling. Replies are read aloud with ElevenLabs voices. |
| **Queue display** | Each token page shows how many people are ahead and the estimated wait, updating live, plus "when should I leave home?" |
| **Reception** | A staff desk to add walk-ins, call the next patient, mark done or no-show, move someone up for priority, and pause a doctor. |
| **Hospital office** | An admin dashboard with every token and slot request, today's numbers by department, and Mitra (Gemini) usage. |
| **Safety** | An Emergency / call 112 button on every page. Emergency words in the chat (chest pain, bleeding, unconscious…) show the 112 message before Gemini is even called. QueueMitra never gives medical advice. |

No login and no app install for patients. A 6-digit code (OTP), sent by text message **or email**, confirms each booking and cancellation.

## Try it

**Live demo:** _add the deployed link here_

Demo logins (sample data only):

| Role | Where | Login |
|---|---|---|
| Hospital admin | `/login` | `admin@samplecity.hospital` / `Admin@2026` |
| Reception staff | `/staff` | PIN `4321` |

Without an SMS gateway or email service the app runs in **demo mode**: the code is shown on screen, labelled "Demo mode".

Run it locally (Node.js 20 or newer):

```bash
cd app
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

For production: `npm run build && npm start`. Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`.

## What it does

### For patients

| Step | What happens |
|---|---|
| **1. Pick a doctor** | Five departments with the doctor and room shown |
| **2. Pick a time** | Free 15-minute slots for the next week, with how many places are left |
| **3. Your details** | Name, then a mobile number **or** an email, then the 6-digit code; book for someone else if needed |
| **4. Your token** | The token, room and time, live position and wait, a leave-home planner, and cancel with a code |

![Choose a doctor and time](docs/screens/02-book-time.png)

![Your details and phone code](docs/screens/03-book-details.png)

![Live token page](docs/screens/04-token.png)

### Ask Mitra instead

Type, or tap the mic and speak: "I want to see the ENT doctor tomorrow." Mitra (Gemini) checks real free slots, repeats the details, verifies the phone number and books, then shows the token right in the chat. Tick **Read replies aloud** and replies are spoken with an ElevenLabs voice (the browser's own voice if no key is set).

![Booking by chat with Mitra](docs/screens/05-gemini.png)

![Emergency words go straight to 112](docs/screens/06-emergency.png)

### For the hospital

![Hospital dashboard](docs/screens/07-hospital-dashboard.png)

![Reception staff desk](docs/screens/08-staff-desk.png)

![Live queue board](docs/screens/09-live-queue.png)

## How Gemini is used

Mitra runs on the server with the Google Gen AI SDK (`@google/genai`, model `gemini-3.5-flash-lite` by default) and **function calling**. Gemini can only act through these tools, and every argument is checked again with the same validation the booking form uses:

| Tool | What it does |
|---|---|
| `get_hospital_info` | Departments, doctors, rooms, hours, visiting hours, documents to bring |
| `check_slots` | Free 15-minute slots for a department on a date |
| `send_phone_code` / `verify_phone_code` | Sends and checks the 6-digit code for the mobile number |
| `book_appointment` | Books the slot and returns the token, only after the number is verified and the user says yes |
| `get_queue_status` | Position and estimated wait for a token |
| `cancel_booking` | Cancels a waiting token (verified number only) |

Emergency words are caught before Gemini is called. Full phone numbers are never shown back, only the last 4 digits. Code: [`app/src/server/agent.ts`](app/src/server/agent.ts) and [`app/src/server/gemini.ts`](app/src/server/gemini.ts).

## Pages

| Page | Who | What |
|---|---|---|
| `/` | Everyone | Home: book or track, choose Bengali, Hindi or English |
| `/book` | Patients | 3-step booking form and Mitra side by side |
| `/track`, `/token/G-12` | Patients | Live position and wait for a token; cancel with a code |
| `/queue` | Everyone | Live queue board for all departments |
| `/login`, `/hospital` | Hospital admin | Sign in, then the admin dashboard |
| `/staff` | Reception | Walk-ins, call next, priority, pause a doctor (PIN) |

## Settings (`app/.env.local`)

| Setting | What it does | If empty |
|---|---|---|
| `GEMINI_API_KEY` | Turns the assistant on (free key from Google AI Studio) | The assistant says "offline"; the form still works |
| `GEMINI_MODEL` | Gemini model to use | `gemini-3.5-flash-lite` |
| `HOSPITAL_ADMIN_EMAIL` / `HOSPITAL_ADMIN_PASSWORD` | The hospital admin login | Demo login above |
| `STAFF_PIN` | PIN for the reception screen | Demo PIN `4321` |
| `SMS_WEBHOOK_URL` | Where phone codes are sent for an SMS gateway | Demo mode: the code is shown on screen |
| `RESEND_API_KEY` / `EMAIL_FROM` | Sends email codes through [Resend](https://resend.com) | Demo mode: the code is shown on screen |
| `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID` / `ELEVENLABS_MODEL` | Reads Mitra's replies aloud with [ElevenLabs](https://elevenlabs.io) in an **Indian voice** (key stays on the server). Without a voice ID, the first Indian-accent voice in your ElevenLabs account is used | The browser's own voice is used |

Set your own logins on any public deploy.

## Tech

- **Next.js 16 + React 19 + TypeScript**, Tailwind CSS 4
- **Google Gen AI SDK** (`@google/genai`) with function calling
- **ElevenLabs** text-to-speech (multilingual) for read-aloud replies; **Resend** for email codes
- **zod** validation on every request, 16 KB body cap, rate limits per visitor and overall caps on bookings, phone codes and Gemini calls
- Phone codes expire after 5 minutes with 5 tries; admin passwords hashed with scrypt; httpOnly SameSite session cookies; a Content Security Policy on every page
- **Vitest** unit tests and **Playwright** end-to-end tests in Chrome and Safari

## Honest limits of this demo

- All hospital data is fake demo data ("Sample City Hospital", "Dr. Sample …").
- Data lives in memory on one server, so a restart clears it. The store is one module (`app/src/server/store.ts`), ready to swap for Postgres.
- Real SMS needs an Indian SMS gateway (for example 2Factor or MSG91) with a DLT-registered template.

## Team Ace

- Himanshu Kumar
- Subhra Jyoti Roy

Built at Hack The Day 2026. AI tools used while building: Claude Code.
