// Shared API contract (docs/api.md). Frontend and backend both import from here.
// Types only plus the zod input schemas; no server code.
import { z } from "zod";

export type TokenStatus = "waiting" | "serving" | "done" | "skipped" | "cancelled";
export type TokenSource = "agent" | "form" | "walkin";

export type Department = {
  id: string;
  name: string;
  prefix: string;
  doctor: string;
  room: string;
  hours: string;
  avgMinutes: number;
  paused: boolean;
};

export type TokenView = {
  code: string;
  deptName: string;
  room: string;
  doctor: string;
  status: TokenStatus;
  position: number; // patients ahead
  estWaitMin: number; // position x dept.avgMinutes
  paused: boolean;
  slotStart: string; // ISO
  nearTurn: boolean; // position <= 3
};

export type ApiError = { error: string };

// GET /api/hospital
export type HospitalResponse = {
  name: string;
  address: string;
  visitingHours: string;
  documents: string[];
  departments: Department[];
};

// GET /api/slots?dept=ENT&date=YYYY-MM-DD
export type Slot = { start: string; left: number };
export type SlotsResponse = { slots: Slot[] };

// POST /api/book
export type BookResponse = { token: TokenView };

// GET /api/token/[code]
export type TokenResponse = { token: TokenView };

// POST /api/token/[code]/cancel
export type OkResponse = { ok: true };

// GET /api/queue?dept=ENT
export type QueueResponse = {
  dept: string;
  nowServing: string | null;
  next: string[];
  waiting: number;
  paused: boolean;
  updatedAt: string; // ISO
};

// POST /api/agent
export type AgentAction = {
  tool: string;
  args: Record<string, unknown>; // phone masked
  ok: boolean;
  summary: string;
};
export type AgentResponse = {
  reply: string;
  actions: AgentAction[];
  token?: TokenView;
  emergency?: true;
};
// 429 (busy) and 503 (offline, quota, error) also carry a ready-to-show reply in the chosen language.
export type AgentErrorResponse = { error: string; reply: string; actions: AgentAction[] };
export type AgentLang = "en" | "hi" | "bn";

// Staff
export type WalkinResponse = { token: TokenView };
export type StaffTokenRow = {
  code: string;
  name: string;
  forName?: string;
  phoneLast4: string;
  status: TokenStatus;
  priority: boolean;
  source: TokenSource;
  slotStart: string;
};
export type StaffDeptQueue = {
  dept: Department;
  nowServing: StaffTokenRow | null;
  waitingList: StaffTokenRow[]; // in call order (priority first)
  doneCount: number;
  skippedCount: number;
};
export type StaffOverviewResponse = { signedIn: true; departments: StaffDeptQueue[]; updatedAt: string };
// GET /api/staff/overview answers 200 with this when there is no staff session (no console error).
export type StaffSignedOutResponse = { signedIn: false };
export type StaffNextResponse = { ok: true; nowServing: string | null };
// GET /api/staff/stats (staff session required, 401 otherwise). Everything counts today (India time).
export type StaffStatsResponse = {
  tokensToday: number;
  waitingNow: number;
  servedToday: number; // status "done"
  skippedToday: number;
  avgWaitMin: number; // average estimated wait of the patients waiting now, rounded
  bookingsBySource: { agent: number; form: number; walkin: number };
  perDept: Array<{ dept: string; name: string; waiting: number; served: number; avgMinutes: number; paused: boolean }>;
  gemini: {
    messagesToday: number; // assistant messages received
    toolCallsToday: number;
    bookingsViaAgent: number;
    emergencyRedirects: number;
    fallbackReplies: number; // offline, busy or rate-limited replies
  };
  updatedAt: string; // ISO
};
export type StaffPriorityResponse = { ok: true; priority: boolean }; // priority toggles on/off

// ---------- Input schemas (server validates with these; the client may reuse them) ----------

export const deptIdSchema = z.string().trim().toUpperCase().regex(/^[A-Z]{2,10}$/, "Unknown department");
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-11-27");
export const tokenCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]-\d{1,3}$/, "That token code doesn't look right");
// Indian mobile: 10 digits starting 6-9. Accepts +91 / 0 prefixes and spaces, stores 10 digits.
export const phoneSchema = z
  .string()
  .max(20)
  .transform((value) => value.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"));
export const nameSchema = z.string().trim().min(2, "Name is too short").max(60, "Name is too long");

export const slotsQuerySchema = z.object({ dept: deptIdSchema, date: dateSchema });

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
const oneContact = (v: { phone?: string; email?: string }) => Boolean(v.phone || v.email);

export const bookInputSchema = z.object({
  name: nameSchema,
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  dept: deptIdSchema,
  slotStart: z.iso.datetime({ offset: true, message: "Pick a slot" }),
  forName: nameSchema.optional(),
}).refine(oneContact, { message: "Enter a mobile number or an email", path: ["phone"] });
export type BookInput = z.input<typeof bookInputSchema>;

export const cancelInputSchema = z.object({ phone: phoneSchema.optional(), email: emailSchema.optional() }).refine(oneContact, { message: "Enter a mobile number or an email", path: ["phone"] });

// One-time code for the mobile number (see src/server/otp.ts).
export const otpSendSchema = z
  .object({
    phone: phoneSchema.optional(),
    channel: z.enum(["sms", "email"]).default("sms"),
    email: emailSchema.optional(),
  })
  .refine((v) => (v.channel === "email" ? Boolean(v.email) : Boolean(v.phone)), { message: "Enter your email or mobile number", path: ["email"] });
export const ttsSchema = z.object({ text: z.string().trim().min(1).max(600), lang: z.enum(["en", "hi", "bn"]).default("en") });
export const otpVerifySchema = z.object({ phone: phoneSchema.optional(), email: emailSchema.optional(), code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }).refine(oneContact, { message: "Enter a mobile number or an email", path: ["phone"] });
export type OtpSendResponse = { sent: true; channel: "sms" | "email"; demoCode?: string };
export type OtpVerifyResponse = { verified: true };

export const queueQuerySchema = z.object({ dept: deptIdSchema });

export const agentInputSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "model"]), text: z.string().trim().min(1).max(500) }))
    .min(1)
    .max(20)
    .refine((messages) => messages.at(-1)?.role === "user", "The last message must be from the user."),
  lang: z.enum(["en", "hi", "bn"]).optional(), // the UI language; the reply follows it unless the user writes in another
});
export type AgentInput = z.input<typeof agentInputSchema>;

export const staffLoginSchema = z.object({ pin: z.string().min(1).max(12) });
export const staffDeptSchema = z.object({ dept: deptIdSchema });
export const staffCodeSchema = z.object({ code: tokenCodeSchema });
export const staffWalkinSchema = z.object({
  name: nameSchema,
  dept: deptIdSchema,
  priority: z.boolean().optional(),
});
export const staffPauseSchema = z.object({ dept: deptIdSchema, paused: z.boolean() });

// ---------- Accounts (patient and hospital roles) ----------

export type UserRole = "patient" | "hospital";
export type AuthUser = { name: string; email: string; role: UserRole };

// POST /api/auth/signup and POST /api/auth/login (both set the httpOnly qm_session cookie)
export type AuthResponse = { ok: true; user: AuthUser };
// GET /api/auth/me (always 200)
export type AuthMeResponse = { signedIn: false } | { signedIn: true; user: AuthUser };
// GET /api/me/tokens (patient session only), newest first
export type MyTokensResponse = { tokens: TokenView[] };


export const signupInputSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});
export type SignupInput = z.input<typeof signupInputSchema>;

export const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(72),
});
export type LoginInput = z.input<typeof loginInputSchema>;
