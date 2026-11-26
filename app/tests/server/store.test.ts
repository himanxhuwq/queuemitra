import { beforeEach, describe, expect, it } from "vitest";
import {
  addWalkin,
  bookToken,
  callNext,
  cancelToken,
  getQueue,
  getSlots,
  getTokenView,
  QueueError,
  resetStore,
  togglePriority,
} from "@/server/store";

const NOW = Date.parse("2026-11-26T03:00:00Z"); // 08:30 in India, before ENT opens at 09:00
const slot = (hhmm: string, day = "2026-11-26") => new Date(`${day}T${hhmm}:00+05:30`).toISOString();

function book(phone: string, hhmm: string, day?: string, deptId = "ENT") {
  return bookToken({ name: "Sample Patient", phone, deptId, slotStart: slot(hhmm, day), source: "form" }, NOW);
}

function expectError(fn: () => unknown, status: number) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(QueueError);
    expect((error as QueueError).status).toBe(status);
    return;
  }
  throw new Error("expected an error");
}

beforeEach(() => resetStore(NOW, false));

describe("booking", () => {
  it("issues the first ENT token of the day with no one ahead", () => {
    const token = book("9876543210", "09:00");
    expect(token).toMatchObject({ code: "E-1", deptName: "ENT", status: "waiting", position: 0, estWaitMin: 0, nearTurn: true });
    expect(getTokenView("E-1").code).toBe("E-1");
  });

  it("never puts the phone number in the token view", () => {
    const token = book("9876543210", "09:00");
    expect(JSON.stringify(token)).not.toContain("9876543210");
  });

  it("enforces 4 patients per slot", () => {
    ["9000000001", "9000000002", "9000000003", "9000000004"].forEach((phone) => book(phone, "09:15"));
    expect(getSlots("ENT", "2026-11-26", NOW).find((s) => s.start === slot("09:15"))?.left).toBe(0);
    expectError(() => book("9000000005", "09:15"), 409);
  });

  it("allows one active token per phone per department per day", () => {
    book("9876543210", "09:00");
    expectError(() => book("9876543210", "10:00"), 409);
    expect(book("9876543210", "10:00", "2026-11-26", "EYE").code).toBe("Y-1"); // another department is fine
    expect(book("9876543210", "10:00", "2026-11-27").code).toBe("E-2"); // another day is fine
    cancelToken("E-1", "9876543210", NOW);
    expect(book("9876543210", "10:00").code).toBe("E-3"); // after cancelling, booking again works
  });

  it("rejects off-grid times, closed hours and dates outside the next 7 days", () => {
    expectError(() => book("9876543210", "09:07"), 400);
    expectError(() => book("9876543210", "22:00"), 400);
    expectError(() => book("9876543210", "09:00", "2026-12-10"), 400);
    expectError(() => getSlots("ENT", "2026-11-25", NOW), 400);
  });

  it("caps a department at 300 tokens a day", () => {
    for (let i = 0; i < 300; i += 1) addWalkin({ name: "Sample Walkin", deptId: "GEN" }, NOW);
    expectError(() => addWalkin({ name: "Sample Walkin", deptId: "GEN" }, NOW), 409);
    expectError(() => book("9876543210", "09:00", undefined, "GEN"), 409);
  });

  it("cancels only with the matching phone and gives the same answer for unknown codes", () => {
    book("9876543210", "09:00");
    expectError(() => cancelToken("E-1", "9123456789", NOW), 404);
    expectError(() => cancelToken("E-99", "9876543210", NOW), 404);
    cancelToken("E-1", "9876543210", NOW);
    expect(getTokenView("E-1").status).toBe("cancelled");
  });
});

describe("queue order", () => {
  it("calls priority first, then by slot time, and counts the patient being served as ahead", () => {
    book("9000000001", "09:00"); // E-1
    book("9000000002", "09:15"); // E-2
    book("9000000003", "09:30"); // E-3
    expect(togglePriority("E-3", NOW)).toBe(true);

    expect(callNext("ENT", NOW)).toBe("E-3");
    expect(getTokenView("E-1")).toMatchObject({ position: 1, estWaitMin: 6 });
    expect(getTokenView("E-2")).toMatchObject({ position: 2, estWaitMin: 12 });

    expect(callNext("ENT", NOW)).toBe("E-1");
    expect(getTokenView("E-3").status).toBe("done");
    expect(getQueue("ENT", NOW)).toMatchObject({ nowServing: "E-1", next: ["E-2"], waiting: 1 });
  });

  it("returns null when nobody is waiting", () => {
    expect(callNext("ENT", NOW)).toBeNull();
  });
});

describe("slot dates", () => {
  it("shows exactly the day and time booked, even when the code was used on another day", () => {
    book("9000000001", "09:00"); // today's first ENT token
    const booked = book("9876543210", "10:15", "2026-11-27");
    const shown = getTokenView(booked.code);
    expect(shown.slotStart).toBe(slot("10:15", "2026-11-27"));
    expect(shown.slotStart).toBe("2026-11-27T04:45:00.000Z"); // 10:15 in India
  });
});
