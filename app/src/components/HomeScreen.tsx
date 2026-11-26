"use client";

import { useEffect, useState } from "react";
import type { HospitalResponse } from "@/lib/contracts";
import { LANGS, LANG_NAMES, localizeContent, type Lang } from "@/lib/i18n";
import { AgentBoard } from "./AgentPanel";
import { useT } from "./AuthScreens";
import Link from "next/link";
import { getJSON } from "./api";
import { BookingWizard } from "./BookingWizard";
import { errorKey } from "./format";
import { RetryIcon } from "./icons";
import { useLang } from "./LanguageProvider";

type HospitalState =
  | { status: "loading" }
  | { status: "error"; message: ReturnType<typeof errorKey> }
  | { status: "ready"; data: HospitalResponse };

export function HomeScreen() {
  const { status } = useLang();
  if (status === "pending") return <HomeSkeleton />;
  if (status === "unset") return <LanguageChooser />;
  return <Landing />;
}

function HomeSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 lg:px-6" aria-busy="true">
      <h1 className="sr-only">QueueMitra</h1>
      <div className="qm-skeleton h-12 w-2/3 max-w-xl" />
      <div className="qm-skeleton mt-4 h-6 w-1/2 max-w-md" />
      <div className="qm-skeleton mt-8 h-64 w-full max-w-2xl" />
    </main>
  );
}

function LanguageChooser() {
  const { setLang } = useLang();
  const sub: Record<Lang, string> = {
    bn: "আপনার ভাষা বেছে নিন",
    hi: "अपनी भाषा चुनें",
    en: "Tap your language",
  };
  return (
    <main data-surface="dark" className="flex w-full flex-1 flex-col justify-center bg-board px-4 py-12 text-board-text">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="font-display text-3xl font-bold leading-tight text-board-text md:text-5xl">
          <span lang="bn" className="block">ভাষা বেছে নিন</span>
          <span lang="hi" className="block">भाषा चुनें</span>
          <span lang="en" className="block text-signal">Choose your language</span>
        </h1>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {LANGS.map((l) => (
            <li key={l}>
              <button
                type="button"
                lang={l}
                onClick={() => setLang(l)}
                className="qm-transition flex min-h-32 w-full flex-col items-start justify-end rounded-ticket border-2 border-board-muted/40 bg-board px-6 py-5 text-left hover:border-signal hover:bg-signal hover:text-ink active:translate-y-px"
              >
                <span className="font-display text-4xl font-bold">{LANG_NAMES[l]}</span>
                <span className="mt-1 text-base opacity-80">{sub[l]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function Landing() {
  const a = useT();
  return (
    <main className="flex w-full flex-1 flex-col">
      <section data-surface="dark" className="flex flex-1 items-center overflow-x-clip bg-board text-board-text">
        <div className="mx-auto grid w-full max-w-[90rem] items-center gap-12 px-4 py-14 lg:grid-cols-12 lg:gap-16 lg:px-12 lg:py-12">
          <div className="lg:col-span-7">
            <h1 className="font-display text-4xl font-bold leading-[1.1] text-board-text [overflow-wrap:anywhere] sm:text-5xl md:text-6xl lg:text-[min(5.2vw,9vh)] lg:leading-[1.04]">
              {a("landTitle")}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-board-muted lg:mt-8 lg:max-w-2xl lg:text-xl">{a("landSub")}</p>
            <div className="mt-10 flex flex-wrap gap-4 lg:mt-12 lg:gap-5">
              <Link
                href="/book"
                className="qm-transition inline-flex h-tap-lg items-center gap-3 rounded-md bg-signal px-7 font-display text-lg font-bold lg:h-16 lg:px-8 lg:text-xl text-ink hover:brightness-95 active:translate-y-px"
              >
                {a("book2")}
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/track"
                className="qm-transition inline-flex h-tap-lg items-center gap-3 rounded-md border-2 border-board-text/60 px-7 font-display text-lg font-bold lg:h-16 lg:px-8 lg:text-xl text-board-text hover:border-signal hover:text-signal active:translate-y-px"
              >
                {a("track")}
              </Link>
            </div>
            <p className="mt-8 text-base text-board-muted lg:mt-10 lg:text-lg">
              <span lang="bn">বাংলা</span> / <span lang="hi">हिंदी</span> / English · Gemini assistant · No app to install
            </p>
          </div>
          <div aria-hidden="true" className="relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-lg">
            <div className="ticket-shadow rotate-2">
              <div className="rounded-ticket bg-signal p-8 text-ink lg:p-10">
                <p className="text-base font-semibold lg:text-lg">Your token · Sample</p>
                <p className="token-code tabular mt-2 whitespace-nowrap text-7xl leading-none sm:text-8xl lg:text-[7rem]">E-12</p>
                <div className="my-5 border-t-2 border-dashed border-ink lg:my-6" />
                <p className="font-display text-2xl font-bold lg:text-3xl">ENT, OPD 2</p>
                <p className="mt-1 text-lg lg:mt-2 lg:text-xl">4 people before you · <span className="whitespace-nowrap">about 24 min</span></p>
              </div>
            </div>
            <div className="relative z-10 -mt-4 ml-6 w-[calc(100%-1.5rem)] max-w-72 -rotate-2 rounded-md border border-board-muted/30 bg-board p-4 shadow-float lg:-mt-6 lg:ml-10 lg:max-w-sm lg:p-6">
              <p className="font-mono text-sm font-semibold text-signal lg:text-base">Gemini at work</p>
              <p className="mt-2 font-mono text-sm text-board-text lg:mt-3 lg:text-base">✓ check_slots(ENT)</p>
              <p className="font-mono text-sm text-board-text lg:text-base">✓ book_appointment(09:15)</p>
              <p className="font-mono text-sm text-board-muted lg:text-base">→ token E-12</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export function BookScreen() {
  const { t, lang } = useLang();
  const a = useT();
  const [reload, setReload] = useState(0);
  const [hospital, setHospital] = useState<HospitalState>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    getJSON<HospitalResponse>("/api/hospital").then((res) => {
      if (!alive) return;
      setHospital(res.ok ? { status: "ready", data: res.data } : { status: "error", message: errorKey(res.status) });
    });
    return () => {
      alive = false;
    };
  }, [reload]);

  function goToForm() {
    const el = document.getElementById("book");
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    el.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  }

  const booking =
    hospital.status === "loading" ? (
      <div className="rounded-md border border-line p-6" aria-busy="true" aria-label={t("loading")}>
        <div className="qm-skeleton h-8 w-1/2" />
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="qm-skeleton h-20" />
          ))}
        </div>
      </div>
    ) : hospital.status === "error" ? (
      <div role="alert" className="rounded-md border border-danger bg-danger-soft p-6">
        <p className="text-lg font-semibold text-danger">{t("loadError")}</p>
        <p className="mt-1 text-base text-ink">{t(hospital.message)}</p>
        <button
          type="button"
          onClick={() => {
            setHospital({ status: "loading" });
            setReload((n) => n + 1);
          }}
          className="mt-4 inline-flex h-12 items-center gap-2 rounded-md border-2 border-ink bg-surface px-4 font-semibold text-ink"
        >
          <RetryIcon />
          {t("retry")}
        </button>
      </div>
    ) : (
      <BookingWizard key={lang} departments={hospital.data.departments} />
    );

  return (
    <main className="w-full flex-1">
      <section id="book" className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 pt-8 pb-12 lg:px-8 lg:pt-10 lg:pb-14">
        <h1 className="font-display text-4xl font-bold leading-tight text-ink md:text-5xl">{a("bookTitle")}</h1>
        <p className="mt-2 max-w-measure text-body text-muted">{a("bookSub")}</p>
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {booking}
            {hospital.status === "ready" ? <VisitInfo data={hospital.data} /> : null}
          </div>
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <AgentBoard onUseForm={goToForm} stacked />
          </div>
        </div>
      </section>
    </main>
  );
}

function VisitInfo({ data }: { data: HospitalResponse }) {
  const { t, lang } = useLang();
  return (
    <section aria-label={t("visitingHours")} className="mt-4 grid gap-6 rounded-ticket border border-line bg-surface p-6 md:grid-cols-2">
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("visitingHours")}</h2>
          <p className="mt-1 text-base text-muted">{data.visitingHours}</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("address")}</h2>
          <p className="mt-1 text-base text-muted">{localizeContent(lang, data.address)}</p>
        </div>
      </div>
      <div>
        <h2 className="text-lg font-semibold text-ink">{t("bringDocs")}</h2>
        <ul className="mt-1 list-disc space-y-1 pl-6 text-base text-muted">
          {data.documents.map((doc) => (
            <li key={doc}>{localizeContent(lang, doc)}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
