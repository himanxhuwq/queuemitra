"use client";

import { useLang } from "@/components/LanguageProvider";
import { RetryIcon } from "@/components/icons";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLang();
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight text-ink">{t("errGeneric")}</h1>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex h-14 items-center gap-2 rounded-lg border-2 border-ink px-6 text-lg font-semibold text-ink hover:bg-surface"
      >
        <RetryIcon />
        {t("retry")}
      </button>
    </main>
  );
}
