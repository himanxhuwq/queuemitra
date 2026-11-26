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
  { href: "/admin", key: "navAdmin" },
] as const;

function NavLinks({ pathname }: { pathname: string | null }) {
  const { t } = useLang();
  return (
    <nav aria-label="Main" className="flex min-w-0 items-center gap-1">
      {NAV.map((item) => {
        const active = pathname !== null && (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`qm-transition min-h-tap items-center whitespace-nowrap rounded-md px-2 text-base font-medium sm:px-4 ${
              item.href === "/staff" || item.href === "/admin" ? "hidden sm:inline-flex" : "inline-flex"
            } ${
              active ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-paper hover:text-ink"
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
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-ink"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 lg:px-6">
        <Link href="/" className="flex min-h-tap items-center gap-2 rounded-md font-display font-bold text-ink">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-accent text-sm font-bold text-white">
            Q
          </span>
          <span className="hidden text-lg sm:inline">{t("appName")}</span>
        </Link>
        <Suspense fallback={<NavLinks pathname={null} />}>
          <ActiveNav />
        </Suspense>
        <a
          href="tel:112"
          className="qm-transition ml-auto hidden min-h-tap items-center gap-2 rounded-md bg-danger px-4 font-display text-lg font-bold text-white hover:opacity-90 lg:inline-flex"
        >
          <PhoneIcon />
          {t("emergencyTop")} {t("emergencyMain")}
        </a>
        <label className="ml-auto flex items-center gap-2 lg:ml-0">
          <span className="sr-only">{t("language")}</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="min-h-tap w-24 rounded-md border-2 border-line-strong bg-surface px-2 text-base text-ink sm:w-auto"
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

/** Fixed emergency exit on phones and tablets (full-width bottom bar). On desktop it sits in the sticky header. */
export function EmergencyButton() {
  const { t } = useLang();
  return (
    <a
      href="tel:112"
      aria-label={`${t("emergencyTop")} ${t("emergencyMain")}`}
      className="qm-transition fixed inset-x-0 bottom-0 z-50 flex h-14 items-center justify-center gap-2 bg-danger px-4 text-white shadow-float hover:opacity-90 lg:hidden"
    >
      <PhoneIcon className="size-6 shrink-0" />
      <span className="flex flex-col font-display leading-tight sm:flex-row sm:gap-2">
        <span className="text-base font-semibold">{t("emergencyTop")}</span>
        <span className="text-base font-bold sm:text-lg">{t("emergencyMain")}</span>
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
    <div role="status" className="border-b border-signal bg-signal-soft px-4 py-2 text-center text-base font-medium text-ink">
      {t("offline")}
    </div>
  );
}
