"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { useLang } from "./LanguageProvider";
import { AccountLinks } from "./AuthScreens";
import { PhoneIcon } from "./icons";

const NAV = [
  { href: "/book", key: "navHome" },
  { href: "/track", key: "navTrack" },
  { href: "/queue", key: "navQueue" },
] as const;

function NavLinks({ pathname, className = "" }: { pathname: string | null; className?: string }) {
  const { t } = useLang();
  return (
    <nav aria-label="Main" className={`min-w-0 items-center gap-1 ${className}`}>
      {NAV.map((item) => {
        const active = pathname !== null && pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`qm-transition min-h-tap items-center whitespace-nowrap rounded-md px-2 text-base font-medium sm:px-4 ${
              "inline-flex"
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

function ActiveNav({ className }: { className: string }) {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} className={className} />;
}

export function SiteHeader() {
  const { t } = useLang();
  const ref = useRef<HTMLElement>(null);

  // Dark pages slide under the floating header; they read its height from --qm-header-h.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--qm-header-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <header ref={ref} className="pointer-events-none sticky top-0 z-30 pt-3">
      <div className="mx-auto w-full max-w-7xl px-4 lg:px-8">
      <div className="pointer-events-auto rounded-2xl border border-line bg-surface/90 shadow-[0_8px_30px_-12px_rgba(16,32,28,0.25)] backdrop-blur-md supports-[backdrop-filter]:bg-surface/80">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-ink"
      >
        {t("skipToContent")}
      </a>
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-4 sm:px-4 lg:px-5">
        <Link href="/" className="flex min-h-tap shrink-0 items-center rounded-md font-display text-xl font-bold whitespace-nowrap text-ink">
          Queue Mitra
        </Link>
        <Suspense fallback={<NavLinks pathname={null} className="hidden md:flex" />}>
          <ActiveNav className="hidden md:flex" />
        </Suspense>
        <span className="ml-auto hidden sm:inline">
          <AccountLinks />
        </span>
        <a
          href="tel:112"
          className="qm-transition ml-auto inline-flex min-h-tap shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-danger px-3 font-display text-base font-bold text-white hover:opacity-90 sm:ml-0 sm:px-4 lg:text-lg"
        >
          <PhoneIcon />
          <span className="hidden md:inline">{t("emergencyShort")}</span>
          <span className="md:hidden">112</span>
        </a>
      </div>
      <div className="border-t border-line px-2 md:hidden">
        <Suspense fallback={<NavLinks pathname={null} className="flex justify-between" />}>
          <ActiveNav className="flex justify-between" />
        </Suspense>
      </div>
      </div>
      </div>
    </header>
  );
}

/** Fixed emergency exit on phones and tablets (full-width bottom bar). On wide screens it sits in the sticky header. */
export function EmergencyButton() {
  const { t } = useLang();
  return (
    <a
      href="tel:112"
      aria-label={`${t("emergencyTop")} ${t("emergencyMain")}`}
      className="qm-transition fixed inset-x-0 bottom-0 z-50 flex h-14 items-center justify-center gap-2 bg-danger px-4 text-white shadow-float hover:opacity-90 md:hidden"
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
