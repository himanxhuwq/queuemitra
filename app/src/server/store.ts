// In-memory store for one Node process: departments, slots, tokens and the queue rules.
// Seeded with obviously fake data on first use. Everything resets when the server restarts.
import type {
  Department,
  HospitalResponse,
  QueueResponse,
  Slot,
  StaffDeptQueue,
  StaffOverviewResponse,
  StaffStatsResponse,
  StaffTokenRow,
  TokenSource,
  TokenStatus,
  TokenView,
} from "@/lib/contracts";

export class QueueError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const IST_OFFSET_MS = 330 * 60 * 1000; // India Standard Time, UTC+05:30
const MINUTE_MS = 60 * 1000;
const SLOT_MINUTES = 15;
const SLOT_CAPACITY = 4;
const DAYS_AHEAD = 6; // today + next 6 days
const DAILY_CAP = 300; // tokens per department per day
export const NEAR_TURN_POSITION = 3;

type Dept = Department & { openMin: number; closeMin: number };

type Token = {
  code: string;
  deptId: string;
  day: string; // YYYY-MM-DD in IST
  name: string;
  phone: string; // 10 digits, "" for walk-ins and email bookings
  email?: string; // set when the patient booked with an email instead of a mobile number
  forName?: string;
  slotStart: string; // ISO (UTC)
  status: TokenStatus;
  priority: boolean;
  source: TokenSource;
  createdAt: string;
  seq: number; // global creation order, breaks ties
  userId?: string; // the signed-in patient who booked, if any
};

type State = {
  departments: Dept[];
  tokens: Token[];
  counters: Map<string, number>; // deptId -> last token number (codes never repeat while the server runs)
  seq: number;
  updatedAt: number;
};

const HOSPITAL = {
  name: "Sample City Hospital",
  address: "1 Sample Road, Sample City (demo data)",
  visitingHours: "16:00–19:00",
  documents: [
    "Any photo ID",
    "Previous prescriptions and reports, if you have them",
    "Your token number (on your phone is fine)",
  ],
};

const DEPARTMENT_SEED: Array<Omit<Dept, "hours" | "paused">> = [
  { id: "GEN", name: "General OPD", prefix: "G", doctor: "Dr. Sample Sen", room: "OPD 1", avgMinutes: 5, openMin: 8 * 60, closeMin: 21 * 60 },
  { id: "ENT", name: "ENT", prefix: "E", doctor: "Dr. Sample Rao", room: "OPD 2", avgMinutes: 6, openMin: 9 * 60, closeMin: 20 * 60 },
  { id: "ORTHO", name: "Orthopaedics", prefix: "O", doctor: "Dr. Sample Iyer", room: "OPD 3", avgMinutes: 8, openMin: 10 * 60, closeMin: 19 * 60 },
  { id: "PAED", name: "Paediatrics", prefix: "P", doctor: "Dr. Sample Das", room: "OPD 4", avgMinutes: 7, openMin: 9 * 60, closeMin: 20 * 60 },
  { id: "EYE", name: "Eye", prefix: "Y", doctor: "Dr. Sample Khan", room: "OPD 5", avgMinutes: 6, openMin: 10 * 60, closeMin: 19 * 60 },
];

// ---------- time helpers (all hospital times are IST) ----------

export function istDate(ms: number): string {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function clock(minutes: number): string {
  const hh = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function slotIso(day: string, minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return new Date(`${day}T${hh}:${mm}:00+05:30`).toISOString();
}

export function maskEmail(email: string): string {
  const [user = "", host = ""] = email.split("@");
  return `${user.slice(0, 2)}•••@${host}`;
}

export function maskPhone(phone: string): string {
  return phone ? `******${phone.slice(-4)}` : "";
}

// ---------- state ----------

const globalStore = globalThis as unknown as { __queueMitraStore?: State };

function getState(): State {
  if (!globalStore.__queueMitraStore) {
    globalStore.__queueMitraStore = seed(Date.now());
  }
  return globalStore.__queueMitraStore;
}

/** Tests only: start again from a fresh seed at a fixed time. */
export function resetStore(now: number = Date.now(), withSampleTokens = true): void {
  globalStore.__queueMitraStore = seed(now, withSampleTokens);
}

function seed(now: number, withSampleTokens = true): State {
  const state: State = {
    departments: DEPARTMENT_SEED.map((dept) => ({
      ...dept,
      hours: `${clock(dept.openMin)}–${clock(dept.closeMin)}`,
      paused: false,
    })),
    tokens: [],
    counters: new Map(),
    seq: 0,
    updatedAt: now,
  };
  if (!withSampleTokens) return state;

  // A few sample patients per department so the boards look alive.
  const today = istDate(now);
  let patient = 1;
  for (const dept of state.departments) {
    // The first token (E-1, G-1, ...) is being served, so /token/E-1 always shows a live card.
    const statuses: TokenStatus[] = ["serving", "waiting", "waiting", "waiting", "waiting"];
    statuses.forEach((status, index) => {
      const token = createToken(state, {
        dept,
        day: today,
        name: `Sample Patient ${patient}`,
        phone: `9000${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`, // random: public repo, nobody can cancel seeds
        slotStart: slotIso(today, dept.openMin + index * SLOT_MINUTES),
        source: "form",
        now,
      });
      token.status = status;
      patient += 1;
    });
  }
  return state;
}

function createToken(
  state: State,
  input: {
    dept: Dept;
    day: string;
    name: string;
    phone: string;
    email?: string;
    forName?: string;
    slotStart: string;
    source: TokenSource;
    now: number;
    userId?: string;
  },
): Token {
  const number = (state.counters.get(input.dept.id) ?? 0) + 1;
  state.counters.set(input.dept.id, number);
  state.seq += 1;
  const token: Token = {
    code: `${input.dept.prefix}-${number}`,
    deptId: input.dept.id,
    day: input.day,
    name: input.name,
    phone: input.phone,
    email: input.email,
    forName: input.forName,
    slotStart: input.slotStart,
    status: "waiting",
    priority: false,
    source: input.source,
    createdAt: new Date(input.now).toISOString(),
    seq: state.seq,
    userId: input.userId,
  };
  state.tokens.push(token);
  state.updatedAt = input.now;
  return token;
}

// ---------- lookups ----------

function publicDept(dept: Dept): Department {
  return {
    id: dept.id,
    name: dept.name,
    prefix: dept.prefix,
    doctor: dept.doctor,
    room: dept.room,
    hours: dept.hours,
    avgMinutes: dept.avgMinutes,
    paused: dept.paused,
  };
}

function getDept(state: State, deptId: string): Dept {
  const dept = state.departments.find((d) => d.id === deptId);
  if (!dept) throw new QueueError(404, "We couldn't find that department.");
  return dept;
}

/** Department by id or by name, case-insensitive (the assistant may say "Eye" or "ent"). */
export function resolveDeptId(value: string): string | null {
  const wanted = value.trim().toLowerCase();
  const dept = getState().departments.find((d) => d.id.toLowerCase() === wanted || d.name.toLowerCase() === wanted);
  return dept ? dept.id : null;
}

function tokensOnDay(state: State, deptId: string, day: string): number {
  return state.tokens.filter((t) => t.deptId === deptId && t.day === day).length;
}

function findTodaysToken(state: State, code: string, now: number): Token {
  const token = state.tokens.find((t) => t.code === code && t.day === istDate(now));
  if (!token) throw new QueueError(404, `No token ${code} in today's queue.`);
  return token;
}

/** Waiting tokens for one department and day, in call order: priority first, then slot time, then booking order. */
function waitingInOrder(state: State, deptId: string, day: string): Token[] {
  return state.tokens
    .filter((t) => t.deptId === deptId && t.day === day && t.status === "waiting")
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority ? -1 : 1;
      if (a.slotStart !== b.slotStart) return a.slotStart.localeCompare(b.slotStart);
      return a.seq - b.seq;
    });
}

function servingToken(state: State, deptId: string, day: string): Token | undefined {
  return state.tokens.find((t) => t.deptId === deptId && t.day === day && t.status === "serving");
}

function positionOf(state: State, token: Token): number {
  if (token.status !== "waiting") return 0;
  const ahead = waitingInOrder(state, token.deptId, token.day).findIndex((t) => t.seq === token.seq);
  const beingServed = servingToken(state, token.deptId, token.day) ? 1 : 0;
  return ahead + beingServed;
}

function toView(state: State, token: Token): TokenView {
  const dept = getDept(state, token.deptId);
  const position = positionOf(state, token);
  return {
    code: token.code,
    deptName: dept.name,
    room: dept.room,
    doctor: dept.doctor,
    status: token.status,
    position,
    estWaitMin: position * dept.avgMinutes,
    paused: dept.paused,
    slotStart: token.slotStart,
    nearTurn: token.status === "waiting" && position <= NEAR_TURN_POSITION,
  };
}

function toStaffRow(token: Token): StaffTokenRow {
  return {
    code: token.code,
    name: token.name,
    forName: token.forName,
    phoneLast4: token.phone ? token.phone.slice(-4) : token.email ? maskEmail(token.email) : "",
    status: token.status,
    priority: token.priority,
    source: token.source,
    slotStart: token.slotStart,
  };
}

// ---------- public operations ----------

export function getHospital(): HospitalResponse {
  return { ...HOSPITAL, departments: getState().departments.map(publicDept) };
}

export function getSlots(deptId: string, date: string, now: number = Date.now()): Slot[] {
  const state = getState();
  const dept = getDept(state, deptId);
  const today = istDate(now);
  if (date < today || date > addDays(today, DAYS_AHEAD)) {
    throw new QueueError(400, "Please pick a date within the next 7 days.");
  }

  const slots: Slot[] = [];
  for (let minute = dept.openMin; minute + SLOT_MINUTES <= dept.closeMin; minute += SLOT_MINUTES) {
    const start = slotIso(date, minute);
    const slotEnd = Date.parse(start) + SLOT_MINUTES * MINUTE_MS;
    if (slotEnd <= now) continue; // already over
    const booked = state.tokens.filter((t) => t.deptId === dept.id && t.slotStart === start && t.status !== "cancelled").length;
    slots.push({ start, left: Math.max(0, SLOT_CAPACITY - booked) });
  }
  return slots;
}

export type BookParams = {
  name: string;
  phone: string;
  email?: string;
  deptId: string;
  slotStart: string;
  forName?: string;
  source: TokenSource;
  userId?: string;
};

export function bookToken(params: BookParams, now: number = Date.now()): TokenView {
  const state = getState();
  const dept = getDept(state, params.deptId);
  const slotMs = Date.parse(params.slotStart);
  if (Number.isNaN(slotMs)) throw new QueueError(400, "Please pick a slot.");

  const start = new Date(slotMs).toISOString();
  const day = istDate(slotMs);
  const slot = getSlots(dept.id, day, now).find((s) => s.start === start);
  if (!slot) throw new QueueError(400, "That time isn't available. Please pick another slot.");
  if (slot.left <= 0) throw new QueueError(409, "That slot just filled up. Please pick another one.");

  const existing = state.tokens.find(
    (t) =>
      (params.phone ? t.phone === params.phone : Boolean(params.email) && t.email === params.email) &&
      t.deptId === dept.id &&
      t.day === day &&
      (t.status === "waiting" || t.status === "serving"),
  );
  if (existing) {
    throw new QueueError(409, `This ${params.phone ? "phone" : "email"} already has token ${existing.code} for ${dept.name} that day.`);
  }
  if (tokensOnDay(state, dept.id, day) >= DAILY_CAP) {
    throw new QueueError(409, `${dept.name} is fully booked for that day. Please pick another day.`);
  }

  const token = createToken(state, {
    dept,
    day,
    name: params.name,
    phone: params.phone,
    email: params.email,
    forName: params.forName,
    slotStart: start,
    source: params.source,
    now,
    userId: params.userId,
  });
  return toView(state, token);
}

/** A patient's own tokens, newest first. */
export function tokensForUser(userId: string): TokenView[] {
  const state = getState();
  return state.tokens
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.seq - a.seq)
    .map((t) => toView(state, t));
}

export function getTokenView(code: string): TokenView {
  const state = getState();
  const token = state.tokens.find((t) => t.code === code);
  if (!token) throw new QueueError(404, `We couldn't find token ${code}.`);
  return toView(state, token);
}

export function cancelToken(code: string, phone: string, now: number = Date.now()): void {
  const state = getState();
  const token = state.tokens.find(
    (t) => t.code === code && (t.phone === phone || (Boolean(t.email) && t.email === phone)) && t.status === "waiting" && t.day >= istDate(now),
  );
  // Same message for "no such code" and "wrong phone", so codes can't be probed.
  if (!token) throw new QueueError(404, "No active booking matches that token and phone number.");
  token.status = "cancelled";
  state.updatedAt = now;
}

export function getQueue(deptId: string, now: number = Date.now()): QueueResponse {
  const state = getState();
  const dept = getDept(state, deptId);
  const today = istDate(now);
  const waiting = waitingInOrder(state, dept.id, today);
  return {
    dept: dept.id,
    nowServing: servingToken(state, dept.id, today)?.code ?? null,
    next: waiting.slice(0, 5).map((t) => t.code),
    waiting: waiting.length,
    paused: dept.paused,
    updatedAt: new Date(state.updatedAt).toISOString(),
  };
}

// ---------- staff operations (callers must check the staff session first) ----------

/** Marks the current patient done and calls the next one (priority first). */
export function callNext(deptId: string, now: number = Date.now()): string | null {
  const state = getState();
  const dept = getDept(state, deptId);
  const today = istDate(now);
  const current = servingToken(state, dept.id, today);
  if (current) current.status = "done";
  const next = waitingInOrder(state, dept.id, today)[0];
  if (next) next.status = "serving";
  state.updatedAt = now;
  return next?.code ?? null;
}

export function skipToken(code: string, now: number = Date.now()): void {
  const state = getState();
  const token = findTodaysToken(state, code, now);
  if (token.status !== "waiting" && token.status !== "serving") {
    throw new QueueError(409, `Token ${code} is already ${token.status}.`);
  }
  token.status = "skipped";
  state.updatedAt = now;
}

export function markDone(code: string, now: number = Date.now()): void {
  const state = getState();
  const token = findTodaysToken(state, code, now);
  if (token.status !== "waiting" && token.status !== "serving") {
    throw new QueueError(409, `Token ${code} is already ${token.status}.`);
  }
  token.status = "done";
  state.updatedAt = now;
}

/** Turns priority on or off for a waiting patient; returns the new value. */
export function togglePriority(code: string, now: number = Date.now()): boolean {
  const state = getState();
  const token = findTodaysToken(state, code, now);
  if (token.status !== "waiting") throw new QueueError(409, `Token ${code} is not waiting.`);
  token.priority = !token.priority;
  state.updatedAt = now;
  return token.priority;
}

export function addWalkin(params: { name: string; deptId: string; priority?: boolean }, now: number = Date.now()): TokenView {
  const state = getState();
  const dept = getDept(state, params.deptId);
  const today = istDate(now);
  if (tokensOnDay(state, dept.id, today) >= DAILY_CAP) {
    throw new QueueError(409, `${dept.name} has reached ${DAILY_CAP} tokens today.`);
  }
  const token = createToken(state, {
    dept,
    day: today,
    name: params.name,
    phone: "",
    slotStart: new Date(now).toISOString(),
    source: "walkin",
    now,
  });
  token.priority = params.priority ?? false;
  return toView(state, token);
}

export function setPaused(deptId: string, paused: boolean, now: number = Date.now()): void {
  const state = getState();
  getDept(state, deptId).paused = paused;
  state.updatedAt = now;
}

export function staffOverview(now: number = Date.now()): StaffOverviewResponse {
  const state = getState();
  const today = istDate(now);
  const departments: StaffDeptQueue[] = state.departments.map((dept) => {
    const todays = state.tokens.filter((t) => t.deptId === dept.id && t.day === today);
    const serving = servingToken(state, dept.id, today);
    return {
      dept: publicDept(dept),
      nowServing: serving ? toStaffRow(serving) : null,
      waitingList: waitingInOrder(state, dept.id, today).map(toStaffRow),
      doneCount: todays.filter((t) => t.status === "done").length,
      skippedCount: todays.filter((t) => t.status === "skipped").length,
    };
  });
  return { signedIn: true, departments, updatedAt: new Date(state.updatedAt).toISOString() };
}

/** Today's queue numbers for the staff dashboard (the assistant counters are added by the route). */
export function queueStats(now: number = Date.now()): Omit<StaffStatsResponse, "gemini"> {
  const state = getState();
  const today = istDate(now);
  const todays = state.tokens.filter((t) => t.day === today);
  const waiting = todays.filter((t) => t.status === "waiting");
  const waits = waiting.map((t) => toView(state, t).estWaitMin);
  const totalWait = waits.reduce((sum, minutes) => sum + minutes, 0);

  return {
    tokensToday: todays.length,
    waitingNow: waiting.length,
    servedToday: todays.filter((t) => t.status === "done").length,
    skippedToday: todays.filter((t) => t.status === "skipped").length,
    avgWaitMin: waits.length > 0 ? Math.round(totalWait / waits.length) : 0,
    bookingsBySource: {
      agent: todays.filter((t) => t.source === "agent").length,
      form: todays.filter((t) => t.source === "form").length,
      walkin: todays.filter((t) => t.source === "walkin").length,
    },
    perDept: state.departments.map((dept) => ({
      dept: dept.id,
      name: dept.name,
      waiting: waiting.filter((t) => t.deptId === dept.id).length,
      served: todays.filter((t) => t.deptId === dept.id && t.status === "done").length,
      avgMinutes: dept.avgMinutes,
      paused: dept.paused,
    })),
    updatedAt: new Date(state.updatedAt).toISOString(),
  };
}
