"use client";

import { useEffect, useRef, useState } from "react";
import type { HospitalResponse } from "@/lib/contracts";
import { LANGS, LANG_NAMES, deptLabel, type Lang } from "@/lib/i18n";
import { AgentPanel, useVoiceSupported, type AgentHandle } from "./AgentPanel";
import { getJSON } from "./api";
import { BookingWizard } from "./BookingWizard";
import { errorKey } from "./format";
import { ChatIcon, MicIcon, RetryIcon } from "./icons";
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
    <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 lg:px-6" aria-busy="true">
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
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
      <h1 className="text-center text-xl font-semibold leading-snug tracking-tight text-ink sm:text-2xl">
        <span lang="bn" className="block">ভাষা বেছে নিন</span>
        <span lang="hi" className="block">भाषा चुनें</span>
        <span lang="en" className="block">Choose your language</span>
      </h1>
      <ul className="mt-8 grid gap-4">
        {LANGS.map((l) => (
          <li key={l}>
            <button
              type="button"
              lang={l}
              onClick={() => setLang(l)}
              className="qm-transition flex min-h-24 w-full flex-col items-center justify-center rounded-xl border-2 border-accent bg-white px-6 py-4 text-center hover:bg-accent-soft active:scale-[0.99]"
            >
              <span className="text-3xl font-bold text-accent-strong">{LANG_NAMES[l]}</span>
              <span className="mt-1 text-base text-ink-2">{sub[l]}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

function Home() {
  const { t, lang } = useLang();
  const voiceOk = useVoiceSupported();
  const agentRef = useRef<AgentHandle>(null);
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

  return (
    <>
      <main className="w-full flex-1 lg:pr-[456px]">
        <div className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8 lg:py-12">
          <p className="text-base font-medium text-accent-strong">
            {hospital.status === "ready" ? hospital.data.name : " "}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{t("homeTitle")}</h1>
          <p className="mt-4 max-w-[52ch] text-lg text-ink-2">{t("homeSub")}</p>

          <div className="mt-8">
            {voiceOk ? (
              <button
                type="button"
                onClick={() => agentRef.current?.openAndListen()}
                className="qm-transition inline-flex min-h-20 w-full items-center justify-center gap-4 rounded-xl bg-accent px-8 py-4 text-2xl font-bold text-white shadow-panel hover:bg-accent-strong active:scale-[0.99] sm:w-auto"
              >
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-white/15">
                  <MicIcon className="size-7" />
                </span>
                {t("speakBtn")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => agentRef.current?.open()}
                className="qm-transition inline-flex min-h-16 w-full items-center justify-center gap-4 rounded-xl bg-accent px-8 py-4 text-xl font-bold text-white shadow-panel hover:bg-accent-strong active:scale-[0.99] sm:w-auto"
              >
                <ChatIcon />
                {t("agentTitle")}
              </button>
            )}
            {voiceOk ? <p className="mt-2 max-w-[52ch] text-base text-ink-2">{t("speakHint")}</p> : null}
          </div>

          <h2 className="mt-12 text-lg font-semibold text-ink">{t("orSteps")}</h2>
          <div className="mt-4">
            {hospital.status === "loading" ? (
              <div className="rounded-xl border border-line p-6" aria-busy="true" aria-label={t("loading")}>
                <div className="qm-skeleton h-8 w-1/2" />
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="qm-skeleton h-20" />
                  ))}
                </div>
              </div>
            ) : hospital.status === "error" ? (
              <div role="alert" className="rounded-xl border border-danger bg-danger-soft p-6">
                <p className="text-lg font-semibold text-danger">{t("loadError")}</p>
                <p className="mt-1 text-base text-ink">{t(hospital.message)}</p>
                <button
                  type="button"
                  onClick={() => {
                    setHospital({ status: "loading" });
                    setReload((n) => n + 1);
                  }}
                  className="mt-4 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-ink bg-white px-4 font-semibold text-ink"
                >
                  <RetryIcon />
                  {t("retry")}
                </button>
              </div>
            ) : (
              <BookingWizard key={lang} departments={hospital.data.departments} />
            )}
          </div>

          {hospital.status === "ready" ? <HospitalFacts data={hospital.data} /> : null}
        </div>
      </main>
      <AgentPanel ref={agentRef} onUseForm={goToForm} />
    </>
  );
}

function HospitalFacts({ data }: { data: HospitalResponse }) {
  const { t, lang } = useLang();
  return (
    <section aria-label={data.name} className="mt-12 grid gap-8 border-t border-line pt-8 md:grid-cols-2">
      <div>
        <h2 className="text-lg font-semibold text-ink">{t("departments")}</h2>
        <ul className="mt-2 divide-y divide-line">
          {data.departments.map((d) => (
            <li key={d.id} className="py-2">
              <p className="text-base font-semibold text-ink">{deptLabel(lang, d.prefix, d.name)}</p>
              <p className="text-sm text-ink-2">
                {d.doctor}, {d.room}, {d.hours}
              </p>
              {d.paused ? <p className="text-sm font-medium text-warn">{t("pausedShort")}</p> : null}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("visitingHours")}</h2>
          <p className="mt-1 text-base text-ink-2">{data.visitingHours}</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("bringDocs")}</h2>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-base text-ink-2">
            {data.documents.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("address")}</h2>
          <p className="mt-1 text-base text-ink-2">{data.address}</p>
        </div>
      </div>
    </section>
  );
}
