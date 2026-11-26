"use client";

import { useEffect, useState } from "react";
import type { HospitalResponse } from "@/lib/contracts";
import { LANGS, LANG_NAMES, deptLabel, localizeContent, type Lang } from "@/lib/i18n";
import { AgentBoard } from "./AgentPanel";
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
  return <Home />;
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

function Home() {
  const { t, lang } = useLang();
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
      <section id="book" className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 pt-10 pb-12 lg:px-8 lg:pt-14 lg:pb-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="font-display text-4xl font-bold leading-tight text-ink md:text-5xl">{t("homeTitle")}</h1>
            <p className="mt-3 max-w-measure text-body text-muted">{t("homeSub")}</p>
            <div className="mt-8">{booking}</div>
          </div>
          <div className="lg:col-span-5">
            {hospital.status === "ready" ? (
              <div className="rounded-ticket border border-line bg-surface p-6">
                <p className="font-display text-xl font-bold text-ink">{hospital.data.name}</p>
                <HospitalFacts data={hospital.data} />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section data-surface="dark" className="bg-board text-board-text">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 lg:px-8 lg:py-16">
          <div className="grid items-end gap-6 lg:grid-cols-12">
            <h2 className="font-display text-3xl font-bold leading-tight text-board-text md:text-5xl lg:col-span-7">
              <span className="block">{t("heroA")}</span>
              <span className="block text-signal">{t("heroB")}</span>
            </h2>
            <p className="text-body text-board-muted lg:col-span-5">{t("heroSub")}</p>
          </div>
          <div className="mt-10">
            <AgentBoard onUseForm={goToForm} />
          </div>
        </div>
      </section>
    </main>
  );
}

function HospitalFacts({ data }: { data: HospitalResponse }) {
  const { t, lang } = useLang();
  return (
    <section aria-label={data.name} className="mt-4 grid gap-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">{t("departments")}</h2>
        <ul className="mt-2 divide-y divide-line">
          {data.departments.map((d) => (
            <li key={d.id} className="py-2">
              <p className="text-base font-semibold text-ink">{deptLabel(lang, d.prefix, d.name)}</p>
              <p className="text-sm text-muted">
                {d.doctor}, {d.room}, {d.hours}
              </p>
              {d.paused ? <p className="text-sm font-medium text-ink">{t("pausedShort")}</p> : null}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("visitingHours")}</h2>
          <p className="mt-1 text-base text-muted">{data.visitingHours}</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("bringDocs")}</h2>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-base text-muted">
            {data.documents.map((doc) => (
              <li key={doc}>{localizeContent(lang, doc)}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("address")}</h2>
          <p className="mt-1 text-base text-muted">{localizeContent(lang, data.address)}</p>
        </div>
      </div>
    </section>
  );
}
