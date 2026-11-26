# Product

<!-- impeccable:product-schema 1 -->

> Written by the Forge product-manager in hackathon sprint mode from `docs/brief/brief.md` and
> `docs/api.md` (both set live with Himanshu). No interview round was run: the idea and scope were
> fixed before this file. Personas below are inferred from the brief, marked as such.

## Platform

web (phone browsers first, desktop also; nothing may break at 375 px)

## Users

The audience is the **mass public at a busy government-style OPD**, plus the reception staff who
run the queue. Personas (inferred from the brief, to confirm at G1):

1. **Elderly patient, speaks only Bengali.** Weak eyesight, unsure with phones, may be standing in
   a crowded hall. Needs: the whole screen in Bengali from the first tap, a huge token number, the
   wait in plain minutes, the option to speak instead of type, nothing that needs reading English.
2. **Daily-wage worker, low literacy, speaks Hindi.** Losing a day's pay to waiting. Needs: to talk
   to the assistant in Hindi (voice if available), short replies, the fewest fields possible, a clear
   "leave home now / your turn is near" signal so he can wait outside or keep working.
3. **Son or daughter booking for a parent.** Confident with phones, often booking from another
   place. Needs: "booking for someone else" (patient name differs from the booker), a token link to
   send to the parent, live position so they can time the trip.
4. **Reception staff at the busiest hour.** Dozens of people at the counter, interrupted constantly.
   Needs: one-tap Call next, Skip (no-show), Done, Add walk-in, mark Priority, Pause a doctor;
   every department at a glance; no accidental public access to names.

## Product Purpose

QueueMitra replaces the crowd at the registration window with a digital token and a live queue.
A patient books (by chat, voice or a plain form), gets a token, and watches their position and
estimated wait from anywhere; staff move the queue with one tap.

**Success action:** a patient leaves with a token (code like `E-12`) and can see their live
position and estimated wait. For staff: pressing Call next updates every patient screen.

## Positioning

The assistant books in Bengali, Hindi or English through Gemini function calling, and an Agent
activity panel shows each tool call live (`check_slots` → `book_appointment` → `E-12`), so the
patient (and the judges) see the agent act, not just talk. A plain form always works as backup.

## Operating Context

- Hackathon demo (MLH Hack Day, judged on the live demo and "Best Use of Gemini API").
- Patients use their own phone, often on weak data, in a noisy hall or at home before leaving.
- The queue board can be shown on a hall screen; the staff screen runs at the reception desk.
- One Node process, in-memory data, seeded on first use; restarting resets the demo.

## Capabilities and Constraints

- **Hospital management only. No medical advice, ever.** Questions about symptoms, medicines or
  diagnosis get "please ask the doctor at your visit".
- **Emergencies are never booked.** Emergency words send the patient to Casualty / call 112.
- Languages: **bn, hi, en** across the patient UI and the assistant's replies.
- The Gemini key is read only from `GEMINI_API_KEY`; without it the assistant says it is offline and
  the form keeps working.
- Staff actions sit behind a PIN (`STAFF_PIN`, demo default `4321`).
- Phone numbers are never shown in full anywhere: last 4 digits only.
- The repo is public; the README shows where Gemini is called and declares the AI tools used.

## Brand Commitments

- Name: **QueueMitra** ("queue friend").
- Tone: **plain, warm, short.** Sentences a tired, worried person understands at a glance. No
  jargon, no medical words, no exclamation marks, no blame ("You missed your turn" becomes "Your
  turn passed. Please see reception.").
- Visual constraints set in the brief (binding for the art-director, recorded only): calm and
  clinical, white and ink with one accent teal `#0F766E`, a huge readable token number.

## Evidence on Hand

- None real. All hospital data is **obviously fake seed data** ("Sample City Hospital",
  "Dr. Sample …"). No real hospital, doctor, patient, review or statistic may appear.
- No testimonials, logos, usage numbers or wait-time claims exist; none may be invented.

## Product Principles

1. **The token is the product.** Every path ends at a token page with position and wait.
2. **Language first, then everything.** The patient picks a language once and never meets another.
3. **The form always works.** The assistant is the wow; the form is the floor.
4. **Safety beats helpfulness.** Emergencies go to 112; medical questions go to the doctor.
5. **Show the agent working.** Every tool call is visible in the activity panel.

## Accessibility & Inclusion

WCAG 2.2 AA. Low literacy and older eyes: large type for the token and wait, plain words, icons
with text labels (never icon-only), `<html lang>` set to the chosen language so screen readers
pronounce Bengali and Hindi correctly, voice input where the browser supports it, visible focus,
reduced motion respected.
