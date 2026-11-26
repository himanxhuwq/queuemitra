"use client";

import Link from "next/link";
import { useLang } from "@/components/LanguageProvider";
import { TicketIcon } from "@/components/icons";

export default function NotFound() {
  const { t } = useLang();
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight text-ink">404</h1>
      <p className="mt-2 text-lg text-ink-2">{t("errGeneric")}</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-14 items-center gap-2 rounded-lg bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong"
      >
        <TicketIcon />
        {t("getToken")}
      </Link>
    </main>
  );
}
