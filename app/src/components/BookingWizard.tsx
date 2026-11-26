"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nameSchema, phoneSchema, type BookResponse, type Department, type OtpSendResponse, type SlotsResponse } from "@/lib/contracts";
import { deptLabel } from "@/lib/i18n";
import { getJSON, postJSON } from "./api";
import { errorKey, formatTime, nextDays } from "./format";
import { BackIcon, ClockIcon, NextIcon, RetryIcon, TicketIcon } from "./icons";
import { useLang } from "./LanguageProvider";

type SlotsState = { key: string; slots: SlotsResponse["slots"]; error: string | null; fetchedAt: number };

export function BookingWizard({ departments }: { departments: Department[] }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dept, setDept] = useState<Department | null>(null);
  const [days] = useState(() => nextDays(lang));
  const [date, setDate] = useState(() => days[0].value);
  const [slot, setSlot] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [slotsState, setSlotsState] = useState<SlotsState | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [forOther, setForOther] = useState(false);
  const [forName, setForName] = useState("");
  const [errors, setErrors] = useState<{ name?: boolean; phone?: boolean; forName?: boolean }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // One-time code: sent for this number, typed code, demo code shown when no SMS gateway is set.
  const [otpFor, setOtpFor] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [otpErr, setOtpErr] = useState<string | null>(null);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [verifiedFor, setVerifiedFor] = useState<string | null>(null);

  const [searching, setSearching] = useState(false);
  const [noneThisWeek, setNoneThisWeek] = useState(false);
  // Opens on the first day with free times: true until the patient picks a day themselves.
  const autoDayRef = useRef(true);

  const slotsKey = dept ? `${dept.id}|${date}|${reload}` : null;
  const findNextFreeRef = useRef<(fromDate: string) => Promise<void>>(async () => {});
  useEffect(() => {
    findNextFreeRef.current = findNextFree;
  });
  const slotsReady = slotsState && slotsState.key === slotsKey ? slotsState : null;

  useEffect(() => {
    if (!dept || !slotsKey) return;
    let alive = true;
    getJSON<SlotsResponse>(`/api/slots?dept=${encodeURIComponent(dept.id)}&date=${date}`).then((res) => {
      if (!alive) return;
      const fetchedAt = Date.now();
      setSlotsState({
        key: slotsKey,
        slots: res.ok ? res.data.slots : [],
        error: res.ok ? null : t(errorKey(res.status)),
        fetchedAt,
      });
      if (res.ok && autoDayRef.current && !hasFree(res.data.slots, fetchedAt)) {
        autoDayRef.current = false;
        void findNextFreeRef.current(date);
      }
    });
    return () => {
      alive = false;
    };
  }, [dept, date, slotsKey, t]);

  function hasFree(slots: SlotsResponse["slots"], now: number) {
    return slots.some((s) => s.left > 0 && new Date(s.start).getTime() > now);
  }

  /** Steps forward through the booking window and lands on the first day with a free time. */
  async function findNextFree(fromDate: string) {
    if (!dept) return;
    setSearching(true);
    setNoneThisWeek(false);
    const start = days.findIndex((d) => d.value === fromDate);
    for (let i = start + 1; i < days.length; i++) {
      const res = await getJSON<SlotsResponse>(`/api/slots?dept=${encodeURIComponent(dept.id)}&date=${days[i].value}`);
      if (res.ok && hasFree(res.data.slots, Date.now())) {
        setSearching(false);
        setDate(days[i].value);
        setSlot(null);
        return;
      }
    }
    setSearching(false);
    setNoneThisWeek(true);
  }

  function goTo(next: 1 | 2 | 3) {
    setStep(next);
    setServerError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function pickDept(d: Department) {
    setDept(d);
    setSlot(null);
    setNoneThisWeek(false);
    if (d.id !== dept?.id) {
      autoDayRef.current = true;
      setDate(days[0].value);
    }
    goTo(2);
  }

  function pickSlot(start: string) {
    setSlot(start);
    goTo(3);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!dept || !slot || sending) return;
    const nameOk = nameSchema.safeParse(name).success;
    const phoneOk = phoneSchema.safeParse(phone).success;
    const forOk = !forOther || nameSchema.safeParse(forName).success;
    const nextErrors = { name: !nameOk, phone: !phoneOk, forName: !forOk };
    setErrors(nextErrors);
    if (!nameOk || !phoneOk || !forOk) {
      const first = !nameOk ? "bk-name" : !phoneOk ? "bk-phone" : "bk-for";
      document.getElementById(first)?.focus();
      return;
    }
    const cleanPhone = phoneSchema.parse(phone);
    setServerError(null);
    setOtpErr(null);

    // 1) no code yet for this number: send one and show the code box
    if (verifiedFor !== cleanPhone && otpFor !== cleanPhone) {
      await sendCode(cleanPhone);
      return;
    }
    // 2) code box shown: check the code first
    if (verifiedFor !== cleanPhone) {
      if (!/^\d{6}$/.test(otp.trim())) {
        setOtpErr(t("errOtp"));
        document.getElementById("bk-otp")?.focus();
        return;
      }
      setSending(true);
      const check = await postJSON<unknown>("/api/otp/verify", { phone: cleanPhone, code: otp.trim() });
      if (!check.ok) {
        setSending(false);
        setOtpErr(check.status === 400 ? t("otpWrong") : t(errorKey(check.status)));
        document.getElementById("bk-otp")?.focus();
        return;
      }
      setVerifiedFor(cleanPhone);
    }
    // 3) verified: book
    setSending(true);
    const res = await postJSON<BookResponse>("/api/book", {
      name: name.trim(),
      phone,
      dept: dept.id,
      slotStart: slot,
      ...(forOther ? { forName: forName.trim() } : {}),
    });
    if (res.ok) {
      router.push(`/token/${encodeURIComponent(res.data.token.code)}`);
      return;
    }
    setSending(false);
    setServerError(t(errorKey(res.status)));
    if (res.status === 409) {
      setReload((n) => n + 1);
      setSlot(null);
      goTo(2);
    }
  }

  async function sendCode(cleanPhone: string) {
    setSending(true);
    setOtpErr(null);
    const res = await postJSON<OtpSendResponse>("/api/otp/send", { phone: cleanPhone });
    setSending(false);
    if (!res.ok) {
      setOtpErr(t(errorKey(res.status)));
      return;
    }
    setOtpFor(cleanPhone);
    setOtp("");
    setDemoCode(res.data.demoCode ?? null);
    requestAnimationFrame(() => document.getElementById("bk-otp")?.focus());
  }

  const openSlots =
    slotsReady && !slotsReady.error ? slotsReady.slots.filter((s) => new Date(s.start).getTime() > slotsReady.fetchedAt) : [];
  const noOpenSlots = openSlots.length === 0 || openSlots.every((s) => s.left <= 0);

  const deptName = dept ? deptLabel(lang, dept.prefix, dept.name) : "";
  const titles = { 1: t("step1Title"), 2: t("step2Title"), 3: t("step3Title") } as const;
  const dayLabel = (i: number, weekday: string) => (i === 0 ? t("today") : i === 1 ? t("tomorrow") : weekday);

  return (
    <section id="book" aria-labelledby="book-title" className="rounded-md border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <p className="sr-only">{t("stepOf", { n: step })}</p>
        <ol aria-hidden="true" className="flex items-center gap-2">
          {[1, 2, 3].map((n) => (
            <li
              key={n}
              className={`h-2 rounded-full qm-transition ${n === step ? "w-8 bg-accent" : n < step ? "w-2 bg-accent" : "w-2 bg-line"}`}
            />
          ))}
        </ol>
        {step > 1 ? (
          <button
            type="button"
            onClick={() => goTo((step - 1) as 1 | 2)}
            className="qm-transition inline-flex h-tap-lg items-center gap-2 rounded-md border-2 border-accent bg-surface px-4 text-xl font-semibold text-accent-strong hover:bg-accent-soft active:translate-y-px"
          >
            <BackIcon />
            {t("back")}
          </button>
        ) : null}
      </div>

      <h2 id="book-title" ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
        {titles[step]}
      </h2>

      {step > 1 && dept ? (
        <p className="mt-2 text-base text-muted">
          {t("yourChoice")}: <strong className="text-ink">{deptName}</strong>
          {step === 3 && slot ? (
            <>
              , <strong className="text-ink">{formatTime(slot, lang)}</strong>
            </>
          ) : null}
        </p>
      ) : null}

      {serverError ? (
        <p role="alert" className="mt-4 rounded-md border border-danger bg-danger-soft px-4 py-2 text-base font-medium text-danger">
          {serverError}
        </p>
      ) : null}

      {step === 1 ? (
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {departments.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => pickDept(d)}
                className="qm-transition flex min-h-16 w-full items-center gap-4 rounded-md border-2 border-line bg-surface p-4 text-left hover:border-accent hover:bg-accent-soft active:translate-y-px"
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-soft text-lg font-bold text-accent-strong">
                  {d.prefix}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-lg font-semibold text-ink">{deptLabel(lang, d.prefix, d.name)}</span>
                  <span className="text-sm text-muted">
                    {d.doctor}, {d.room}
                  </span>
                  {d.paused ? <span className="mt-1 text-sm font-medium text-ink">{t("doctorBusy")}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 space-y-6">
          {dept?.paused ? (
            <p className="rounded-md border border-signal bg-signal-soft px-4 py-2 text-base font-medium text-ink">{t("doctorBusy")}</p>
          ) : null}
          <fieldset className="min-w-0">
            <legend className="text-base font-semibold text-ink">{t("day")}</legend>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {days.map((d) => (
                <label
                  key={d.value}
                  className="qm-transition flex min-h-14 min-w-0 cursor-pointer flex-col sm:min-w-24 items-center justify-center rounded-md border-2 border-line px-4 py-2 text-center has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent"
                >
                  <input
                    type="radio"
                    name="day"
                    value={d.value}
                    checked={date === d.value}
                    onChange={() => {
                      autoDayRef.current = false;
                      setNoneThisWeek(false);
                      setDate(d.value);
                      setSlot(null);
                    }}
                    className="sr-only"
                  />
                  <span className="text-base font-semibold text-ink">{dayLabel(d.index, d.weekday)}</span>
                  <span className="text-sm text-muted">{d.sub}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="text-base font-semibold text-ink">{t("time")}</legend>
            {searching ? (
              <p role="status" className="mt-2 flex items-center gap-2 rounded-md bg-paper px-4 py-4 text-base text-muted">
                <ClockIcon className="size-6 qm-pulse" />
                {t("searching")}
              </p>
            ) : !slotsReady ? (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-busy="true" aria-label={t("loading")}>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="qm-skeleton h-16" />
                ))}
              </div>
            ) : slotsReady.error ? (
              <div className="mt-2 flex flex-wrap items-center gap-4">
                <p role="alert" className="text-base text-danger">{slotsReady.error}</p>
                <button
                  type="button"
                  onClick={() => setReload((n) => n + 1)}
                  className="inline-flex h-12 items-center gap-2 rounded-md border-2 border-ink px-4 font-semibold text-ink"
                >
                  <RetryIcon />
                  {t("retry")}
                </button>
              </div>
            ) : noOpenSlots ? (
              <div className="mt-2 rounded-md bg-paper px-4 py-4">
                <p className="text-base text-ink">{noneThisWeek ? t("noSlotsWeek") : t("noSlots")}</p>
                {!noneThisWeek && days.findIndex((d) => d.value === date) < days.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => void findNextFree(date)}
                    className="qm-transition mt-4 inline-flex h-tap-lg items-center gap-2 rounded-md bg-accent px-6 text-xl font-semibold text-white hover:bg-accent-strong active:translate-y-px"
                  >
                    <NextIcon />
                    {t("nextFreeDay")}
                  </button>
                ) : null}
              </div>
            ) : (
                  <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                    {openSlots.map((s) => {
                      const full = s.left <= 0;
                      return (
                        <li key={s.start}>
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => pickSlot(s.start)}
                            aria-pressed={slot === s.start}
                            className="qm-transition flex min-h-16 w-full flex-col items-center justify-center rounded-md border-2 border-line px-2 py-2 hover:border-accent hover:bg-accent-soft disabled:cursor-not-allowed disabled:border-line disabled:bg-paper disabled:text-muted aria-pressed:border-accent aria-pressed:bg-accent-soft"
                          >
                            <span className="tabular text-base font-semibold">{formatTime(s.start, lang)}</span>
                            <span className={`text-sm ${full ? "text-muted" : "text-accent-strong"}`}>
                              {full ? t("full") : t("leftN", { n: s.left })}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
            )}
          </fieldset>
        </div>
      ) : null}

      {step === 3 ? (
        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="bk-name" className="text-base font-semibold text-ink">
              {forOther ? t("yourName") : t("nameLabel")}
            </label>
            <input
              id="bk-name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              aria-invalid={errors.name || undefined}
              aria-describedby={errors.name ? "bk-name-err" : undefined}
              className="h-14 rounded-md border-2 border-line-strong px-4 text-lg text-ink aria-invalid:border-danger"
            />
            {errors.name ? (
              <p id="bk-name-err" className="text-base font-medium text-danger">
                {t("errName")}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="bk-phone" className="text-base font-semibold text-ink">
              {t("phoneLabel")}
            </label>
            <input
              id="bk-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setOtpFor(null);
                setDemoCode(null);
                setOtpErr(null);
              }}
              maxLength={14}
              aria-invalid={errors.phone || undefined}
              aria-describedby={errors.phone ? "bk-phone-err bk-phone-hint" : "bk-phone-hint"}
              className="tabular h-14 rounded-md border-2 border-line-strong px-4 text-lg tracking-wide text-ink aria-invalid:border-danger"
            />
            <p id="bk-phone-hint" className="text-sm text-muted">
              {t("phoneHint")}
            </p>
            {errors.phone ? (
              <p id="bk-phone-err" className="text-base font-medium text-danger">
                {t("errPhone")}
              </p>
            ) : null}
          </div>

          {otpFor && verifiedFor !== otpFor ? (
            <div className="flex flex-col gap-2 rounded-md border-2 border-accent/40 bg-accent-soft p-4">
              <label htmlFor="bk-otp" className="text-base font-semibold text-ink">
                {t("otpLabel")} (••{otpFor.slice(-4)})
              </label>
              <input
                id="bk-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ""));
                  setOtpErr(null);
                }}
                aria-invalid={otpErr ? true : undefined}
                aria-describedby={otpErr ? "bk-otp-err" : undefined}
                className="tabular h-14 w-full max-w-60 rounded-md border-2 border-line-strong bg-surface px-4 font-mono text-2xl tracking-[0.4em] text-ink aria-invalid:border-danger"
              />
              {demoCode ? (
                <p className="text-sm font-medium text-ink">{t("otpDemo", { code: demoCode })}</p>
              ) : null}
              <button
                type="button"
                onClick={() => otpFor && sendCode(otpFor)}
                disabled={sending}
                className="self-start text-base font-semibold text-accent-strong underline underline-offset-4 disabled:opacity-60"
              >
                {t("otpResend")}
              </button>
            </div>
          ) : null}
          {otpErr ? (
            <p id="bk-otp-err" role="alert" className="text-base font-medium text-danger">
              {otpErr}
            </p>
          ) : null}

          <label className="flex min-h-12 cursor-pointer items-center gap-4 rounded-md px-1">
            <input
              type="checkbox"
              checked={forOther}
              onChange={(e) => setForOther(e.target.checked)}
              className="size-6 shrink-0 accent-accent"
            />
            <span className="text-base text-ink">{t("forSomeoneElse")}</span>
          </label>

          {forOther ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="bk-for" className="text-base font-semibold text-ink">
                {t("patientName")}
              </label>
              <input
                id="bk-for"
                name="forName"
                value={forName}
                onChange={(e) => setForName(e.target.value)}
                maxLength={60}
                aria-invalid={errors.forName || undefined}
                aria-describedby={errors.forName ? "bk-for-err" : undefined}
                className="h-14 rounded-md border-2 border-line-strong px-4 text-lg text-ink aria-invalid:border-danger"
              />
              {errors.forName ? (
                <p id="bk-for-err" className="text-base font-medium text-danger">
                  {t("errName")}
                </p>
              ) : null}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={sending}
            className="qm-transition inline-flex h-tap-lg w-full items-center justify-center gap-2 rounded-md bg-accent px-6 text-xl font-semibold text-white hover:bg-accent-strong active:translate-y-px disabled:bg-line disabled:text-muted"
          >
            {sending ? <ClockIcon className="size-6 qm-pulse" /> : <TicketIcon />}
            {sending
              ? t("sending")
              : verifiedFor && verifiedFor === otpFor
                ? t("getToken")
                : otpFor
                  ? t("otpVerifyBook")
                  : t("otpSend")}
          </button>
          <p className="sr-only" aria-live="polite">
            {sending ? t("sending") : ""}
          </p>
        </form>
      ) : null}
    </section>
  );
}
