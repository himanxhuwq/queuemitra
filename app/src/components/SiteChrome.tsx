"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { LANGS, LANG_NAMES, type Lang } from "@/lib/i18n";
import { useLang } from "./LanguageProvider";
import { PhoneIcon } from "./icons";

const NAV = [
  { href: "/", key: "navHome" },
  { href: "/queue", key: "navQueue" },
  { href: "/staff", key: "navStaff" },
] as const;

function NavLinks({ pathname }: { pathname: string | null }) {
  const { t } = useLang();
  return (
    <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto">
      {NAV.map((item) => {
        const active = pathname !== null && (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`qm-transition whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium sm:px-4 sm:text-base ${
              active ? "bg-accent-soft text-accent-strong" : "text-ink-2 hover:bg-surface hover:text-ink"
            }`}
          >
            {t(item.key)}
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveNav() {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} />;
}

export function SiteHeader() {
  const { t, lang, setLang } = useLang();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-ink"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2 rounded-lg font-semibold tracking-tight text-ink">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-accent text-sm font-bold text-white">
            Q
          </span>
          <span className="hidden text-lg sm:inline">{t("appName")}</span>
        </Link>
        <Suspense fallback={<NavLinks pathname={null} />}>
          <ActiveNav />
        </Suspense>
        <label className="ml-auto flex items-center gap-2">
          <span className="sr-only">{t("language")}</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="h-10 rounded-lg border border-control bg-white px-2 text-base text-ink"
          >
            {LANGS.map((l) => (
              <option key={l} value={l} lang={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}

/** Fixed emergency exit on every page: full-width bar on phones, a pill bottom-left on desktop. */
export function EmergencyButton() {
  const { t } = useLang();
  return (
    <a
      href="tel:112"
      aria-label={`${t("emergencyTop")} ${t("emergencyMain")}`}
      className="qm-transition fixed inset-x-0 bottom-0 z-50 flex h-14 items-center justify-center gap-2 border-t-2 border-danger bg-white px-4 text-danger shadow-[0_-4px_16px_rgb(17_24_39/0.08)] hover:bg-danger-soft lg:inset-x-auto lg:bottom-6 lg:left-6 lg:h-14 lg:rounded-full lg:border-2 lg:px-6"
    >
      <PhoneIcon className="size-6 shrink-0" />
      <span className="flex flex-col leading-tight sm:flex-row sm:gap-2">
        <span className="text-sm font-semibold sm:text-base">{t("emergencyTop")}</span>
        <span className="text-base font-bold">{t("emergencyMain")}</span>
      </span>
    </a>
  );
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function OfflineBanner() {
  const { t } = useLang();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div role="status" className="border-b border-warn-line bg-warn-soft px-4 py-2 text-center text-base font-medium text-warn">
      {t("offline")}
    </div>
  );
}
