---
name: Marigold Token
styleSkill: design-riso
tasteSkill: none
tasteDials: { variance: 3, motion: 3, density: 3 }
ux: docs/ux.json
tokens: app/src/styles/design-tokens.css
references:
  - "The printed OPD token slip (Indian public hospitals): the object patients already trust"
  - "Indian railway platform boards (amber numerals on dark): recognisable from across a hall"
  - "design-riso: one paper, two inks, flat colour, no gradients"
---

# Design System: QueueMitra, "Marigold Token"

## 1. The idea in one line
The paper token slip every Indian patient already knows, rebuilt as a calm, voice-first, three-script
interface: one paper, two inks (teal for every action, marigold for the ticket and the "it's you" signal),
and a token number so big a grandmother can read it at arm's length.

Design read: public-service queue app (Operate mode) for the mass public in an Indian government
hospital, elderly and low-literacy users, Bengali / Hindi / English; trust-first, warm, not clinical blue.
Dials: variance 3 (predictable, one column), motion 3 (calm, one authored moment), density 3 (airy, big targets).

Why this stays inside the brief: the brief pins white + ink + ONE accent teal #0F766E, a 16px x 1.25
scale and an 8px grid. All kept. Marigold is not a second accent: it never marks an action, it is the
ticket's paper colour and the status signal ("now serving", "your turn is near"), always under ink text.

## 2. The 3 rules frontend-dev must follow
1. **Teal acts, marigold signals, ink reads.** Anything you can tap is teal (or red for Emergency).
   Marigold is only ever a surface (the ticket, now-serving, near-turn) with ink text on it. Never teal
   text on marigold, never marigold text on paper, never grey text on marigold.
2. **Big and labelled, always.** Every control is at least 48px (`min-h-tap`), primary actions 64px
   (`h-tap-lg`), each one an icon plus a word in the chosen language. Nothing renders below 16px; normal
   sentences are 20px (`text-body`). One primary button per screen.
3. **Only token values.** Colours from `--color-*`, sizes from the 1.25 scale (`text-base` to `text-8xl`,
   `text-body`), spacing in even Tailwind steps (2, 4, 6, 8, 12, 16, 24 = 8px grid), radius sm/md/lg/ticket.
   No hex, no arbitrary `[..px]`, no Tailwind palette colours (`slate-*`, `teal-*`, `red-*`) in components.

## 3. Colour roles (measured, WCAG 2.2)
| Role | Token | Hex | Measured |
|---|---|---|---|
| Page paper | `paper` | #F2F5F3 | background |
| Surface (inputs, sheets) | `surface` | #FFFFFF | background |
| Text | `ink` | #102A27 | 13.84:1 on paper, 15.19:1 on surface, **8.40:1 on marigold (AAA, token number)** |
| Secondary text | `muted` | #4B605C | 6.12:1 on paper, 6.72:1 on surface (not allowed on marigold: 3.71:1) |
| Action (brief accent) | `accent` | #0F766E | white on it 5.47:1; as text on paper 4.99:1 |
| Action hover/pressed | `accent-strong` | #115E59 | white on it 7.58:1 |
| Selected fill | `accent-soft` | #E2F0EC | ink 12.95:1, teal 4.67:1 |
| Ticket / signal | `signal` | #F4B63F | ink on it 8.40:1; 9.44:1 on board (board numerals) |
| Notice fill | `signal-soft` | #FDF0D2 | ink 13.43:1, muted 5.94:1 |
| Danger / Emergency | `danger` | #B42318 | white on it 6.57:1; text on paper 5.99:1 |
| Error fill | `danger-soft` | #FCEBE8 | ink 13.16:1, danger 5.69:1 |
| Success | `success` | #23733A | white on it 5.86:1; text on paper 5.34:1 |
| Control border | `line-strong` | #6E7F7B | 3.84:1 paper, 4.21:1 surface (UI >= 3:1) |
| Hairline (decor only) | `line` | #DAE0DC | 1.24:1, never the only edge of a control |
| Board background | `board` | #0C1F1D | board-text 15.56:1, board-muted 8.44:1 |
| Focus ring | `focus` / `focus-on-dark` | #102A27 / #F4B63F | 13.84:1 on paper / 9.44:1 on board |

Light only, by use scene: bright registration halls and phones in daylight. The hall board (`/queue`)
is the one dark surface (`data-surface="dark"` on its root), because it is a TV read from across a room.

## 4. Type
**Display: Anek** (Ek Type, OFL, Google Fonts). One super-family drawn for Latin, Bangla and Devanagari
together, so the three languages look like one product. Variable weight 100-800 and width 75-125.
Used for headings, buttons, the token code and board numerals.
**Body: Noto Sans + Noto Sans Bengali** (OFL). Noto Sans covers Latin and Devanagari; Noto Sans Bengali
covers Bangla. The most legible open text faces for these scripts at small sizes.
**Mono: Geist Mono**, only in the agent activity log (it shows real function calls; it is code).

Loading: `next/font/google`, one per script, every `.variable` on `<html>` (exact calls in the token
file header). `unicode-range` means a phone downloads only the script it renders. Pass `axes: ["wdth"]`
to the Anek fonts so the wide token setting works.

Scale: 16px root x 1.25. `text-base` 16 (meta, helper), `text-body`/`text-lg` 20 (default sentence),
`text-xl` 25 (button labels), `text-2xl` 31.25 (h1 phone), `text-3xl` 39 (h1 desktop, language tiles),
`text-4xl` 48.8 (people-ahead count), `text-5xl` 61 (board next), `text-6xl` 76 (board now, phone),
`text-7xl` 95 (token code phone), `text-8xl` 119 (token code >= 768px). `text-xs`/`text-sm` are mapped to
16px on purpose: the floor.

Script rules:
- Set `<html lang>` to `bn`, `hi` or `en` when the language is chosen; put `lang` on any span in another
  script (the language tiles). Bengali and Hindi then get taller line heights automatically
  (`--lh-body` 1.5 to 1.7, headings 1.15 to 1.35) so matras and conjuncts never clip.
- Never letter-space Bengali or Devanagari (it breaks the headline bar). No `uppercase` on any label.
- Token code weight 800, `font-stretch: 112%` (`--wdth-token`), `leading-none`, Latin digits always
  (it is what staff call out and what the board shows). Counts and minutes inside sentences use
  `Intl.NumberFormat(locale)`, so Bengali shows ৪ and Hindi shows 4.
- Weights: body 400, emphasis 600, buttons 600, headings 700, token 800. Hierarchy by size and weight,
  never by grey.

## 5. Spacing, size, radius, elevation
- 8px grid: Tailwind even steps only (`p-2` 8, `p-4` 16, `p-6` 24, `p-8` 32, `p-12` 48, `p-16` 64,
  `p-24` 96). `gap-1` (4px) only between an icon and its own label.
- Phone gutter 16, desktop gutter 32; patient column max `max-w-measure` (640px), centred, single column.
  Desktop home only: two columns from 1024px (speak hero left, agent panel right).
- Tap: `min-h-tap` 48 any control; `h-tap-lg` 64 primary buttons, tiles, Back; `size-mic` 96 /
  `md:size-mic-lg` 128 the Tap and speak button. Gap between adjacent targets at least 8.
- Radius: `rounded-sm` 8 chips/badges, `rounded-md` 16 buttons/inputs/tiles/panels, `rounded-ticket` 24
  ticket and sheets, `rounded-full` the mic only.
- Elevation: only the ticket (`shadow-ticket`), the floating agent button and bottom sheet
  (`shadow-float`). Everything else is flat, grouped by space or a `line` hairline.

## 6. Motion
Ease `ease-out` (exponential, cubic-bezier(0.16, 1, 0.3, 1)) everywhere. Press 120ms (`active:translate-y-px`), state 200ms, sheet enter 320ms.
The one authored moment: `animate-ticket-print` (600ms clip-path reveal, top to bottom) when a token is
issued, once. `animate-number-in` (200ms) when people-ahead or wait changes. `animate-listen` ring only
while the mic is listening. Reduced motion: all instant, the ticket simply appears, the ring is static
and the button text says Listening. No scroll animations, no loops on idle UI.

## 7. Components
**Language chooser.** First visit only, full screen, three stacked tiles (`h-tap-lg` min, `text-3xl`
Anek 700, `rounded-md`, surface fill, 2px `line-strong` border). Each tile label is written in its own
script with `lang` set: বাংলা, हिंदी, English, with one line above saying "Choose your
language" in all three scripts. Selected tile: `accent-soft` fill + 2px `accent` border + check icon. After choice
the header shows a language switch: translate icon + the current language word, opens the same three tiles.

**Big buttons.** Anatomy: Phosphor icon (bold weight, 32px primary / 24px secondary) + label in Anek 600
`text-xl`. Primary: `accent` fill, white text, `h-tap-lg`, full width on phone. Secondary: surface fill,
2px `accent` border, `accent` text. Danger: `danger` fill, white text (Emergency only). States: hover
`accent-strong`; focus-visible 3px `focus` ring offset 3px; active `translate-y-px`; disabled `line`
fill + `muted` text + the reason written under it (never a silent grey button); loading keeps width, icon
becomes a 3-dot pulse and the label says what is happening ("Booking"). Labels one line, max 3 words.

**Tap and speak (mic).** The only circle. `size-mic` teal fill, white microphone icon 40px, label
under it (not inside) in Anek 600 `text-xl`. States: idle, listening (`animate-listen` ring + stop icon +
"Listening, tap to stop"), thinking (label "QueueMitra is checking"), unsupported (becomes a secondary
button "Type your question" with keyboard icon).

**Token ticket.** The hero object. `signal` fill, `rounded-ticket`, `shadow-ticket`, ink text only.
Top part: label "Your token" (`text-body` 600) then the code (`text-7xl md:text-8xl`, Anek 800, wide).
A perforation line (2px dashed `ink`) with a half-circle notch cut at each end (radial-gradient mask on
the ticket edge, showing `paper`). Stub below: department +
room (`text-xl` 700), doctor and day/time (`text-body`). Next to or under the ticket on paper: people
ahead (`text-4xl` 700) and wait in minutes. Near turn: a full-width `signal` banner above the ticket with
bell icon "Your turn is near. Go to OPD 2". Serving: big line "Go in now". Loading: ticket-shaped
skeleton in `signal-soft`. Prints in once with `animate-ticket-print`.

**Agent panel + activity list.** Patient chat on `surface`: model bubbles left on `accent-soft` with ink
text, patient bubbles right on `surface` with `line-strong` border, `rounded-md`, `text-body`. Suggestion
chips are secondary buttons: `min-h-tap`, `rounded-md`. Confirm card:
surface, 2px `accent` border, the 4 facts as label/value rows, primary "Yes, book" + secondary "Change".
Activity list ("What QueueMitra did"): a `board`-coloured panel (`data-surface="dark"`), Geist Mono
`text-base`, one row per tool call: status icon (hourglass while running, check in `signal`, X in
`danger-soft`; all pass 3:1 on board) + `check_slots(ENT, 2026-11-27)` + the summary in `board-muted`. Newest at the bottom, `aria-live="polite"`. On desktop it is visible
beside the chat without opening anything.

**Queue board (`/queue`).** `board` background, one row per department: name + room (`board-text`,
Anek 700 `text-2xl`), Now serving in `signal` numerals (`text-6xl` phone, `text-8xl` desktop, tabular),
Next 3 in `board-text` `text-3xl`, Waiting count `board-muted`. Paused: `signal-soft` chip "Doctor on
break". Rows are separated by 24px of space, no rules.

**Staff controls (`/staff`).** Same paper world, denser (staff are trained): `text-base`/`text-body`.
PIN pad: 3x4 grid of `h-tap-lg` keys, `rounded-md`, surface + `line-strong` border, Anek 700 `text-3xl`
digits, 4 dot indicators. Department tabs `min-h-tap` with waiting count badge. Now serving card: token
code `text-6xl` Anek 800 on `signal`, patient name, Done (success fill) and Skip (secondary). Call next is
the single primary, full width `h-tap-lg`. Queue list rows `min-h-tap`, priority shown as an ink-on-
`signal-soft` chip "Priority" with a star icon. Pause doctor is a switch with its state written ("On
break" / "Seeing patients").

**Header.** Wordmark (Anek 700) + hospital name, language switch (translate icon + current language word),
Emergency?. Under 640px the header keeps only the wordmark and Emergency?; the language switch moves to
the first row of the page (ghost button, still icon + word), so nothing overflows at 375px.

**Emergency.** Header button: `danger` fill, white, siren icon + "Emergency?" in the chosen language,
`min-h-tap`, never hidden, never collapsed to an icon. Sheet: `danger-soft` top band, "Go to Casualty
now" (`text-2xl` 700 ink), Call 112 as a `danger` primary `h-tap-lg` (`tel:112`).

**Banners.** Offline / assistant offline / paused: `signal-soft` fill, ink text, icon + one sentence +
the next step. Errors inline: `danger` text 16px+ under the field, field border `danger`, `danger-soft`
fill. Toasts only for "Saved".

Icons: Phosphor (`@phosphor-icons/react`), weight `bold`, one family. Suggested: Microphone, Keyboard,
Translate, Siren, Ticket, Clock, UsersThree, Bell, ArrowLeft, Check, Star, Pause, Phone, ShareNetwork.

## 8. Voice and microcopy
Plain, short, spoken-style sentences in the patient's language. Verbs on buttons ("Book token", "Call
next", "Tap and speak"). Say the next step in every error ("That time just filled. Next free: 10:30").
No medical words beyond department names; never advice ("Please ask the doctor at your visit").
Fake seed names only ("Sample City Hospital", "Dr. Sample Rao"). No em dashes in UI copy.

## 9. Do / Don't
Do
- Make the token code the largest thing on its page, every time.
- Keep one column on phones, one primary action per screen, Back always top-left at 64px.
- Write the reason next to every disabled button.
- Show Tap and speak and Book with form on the first phone screen together.
- Use `aria-live="polite"` for queue numbers and the activity list; announce near-turn once.

Don't
- Don't use blue, gradients, glass, glows, or the default Tailwind palette.
- Don't use icon-only buttons for patients, uppercase labels, eyebrows above headings, or letter-spacing on Indic text.
- Don't put marigold behind a button or use it for links; it means "ticket / it's you" only.
- Don't show any text under 16px, or grey text on marigold.
- Don't use spinners (skeletons in the final shape), modals for simple steps, or shake animations on errors.
- Don't add a second dark section on patient pages (only the board and the activity log are dark).
