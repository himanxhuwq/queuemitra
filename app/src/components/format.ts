// Time and date formatting. The hospital runs on India Standard Time, so every visible time is
// shown in Asia/Kolkata whatever the device says. Digits stay Latin (-u-nu-latn) in every language.

import type { Lang } from "@/lib/i18n";

const TZ = "Asia/Kolkata";

function locale(lang: Lang) {
  return `${lang}-IN-u-nu-latn`;
}

function safe(value: string | number | Date): Date | null {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTime(value: string | number | Date, lang: Lang = "en"): string {
  const d = safe(value);
  return d
    ? new Intl.DateTimeFormat(locale(lang), { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(d)
    : "";
}

export function formatTimeWithSeconds(value: string | number | Date, lang: Lang = "en"): string {
  const d = safe(value);
  return d
    ? new Intl.DateTimeFormat(locale(lang), {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: TZ,
      }).format(d)
    : "";
}

export function formatDay(value: string | number | Date, lang: Lang = "en"): string {
  const d = safe(value);
  return d
    ? new Intl.DateTimeFormat(locale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(d)
    : "";
}

/** YYYY-MM-DD in IST, the format /api/slots expects. */
export function isoDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ }).format(d);
}

export type DayOption = { value: string; index: number; weekday: string; sub: string };

/** Today plus the next six days (the booking window in docs/api.md). Call only in the browser. */
export function nextDays(lang: Lang, count = 7, now: Date = new Date()): DayOption[] {
  const weekday = new Intl.DateTimeFormat(locale(lang), { weekday: "short", timeZone: TZ });
  const short = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", timeZone: TZ });
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    return { value: isoDate(d), index: i, weekday: weekday.format(d), sub: short.format(d) };
  });
}

/** Maps an HTTP status to a dictionary key, so errors show in the chosen language. */
export function errorKey(status: number): "errNetwork" | "errFull" | "errTooMany" | "errGeneric" {
  if (status === 0) return "errNetwork";
  if (status === 409) return "errFull";
  if (status === 429) return "errTooMany";
  return "errGeneric";
}

/** Hour of day (0-23) at the hospital, for grouping slots into morning / afternoon / evening. */
export function hospitalHour(iso: string): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(new Date(iso)));
}
